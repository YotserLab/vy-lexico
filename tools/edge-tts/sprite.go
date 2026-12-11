package main

import (
	"encoding/binary"
	"encoding/json"
	"errors"
	"fmt"
	"regexp"
	"strings"
	"time"
)

const ticksPerSecond = 10_000_000

type wordBoundary struct {
	OffsetTicks   int64
	DurationTicks int64
	Text          string
}

type spriteClip struct {
	Word  string  `json:"word"`
	Start float64 `json:"start"`
	End   float64 `json:"end"`
}

type spriteManifest struct {
	Audio string       `json:"audio"`
	Voice string       `json:"voice"`
	Rate  string       `json:"rate"`
	Clips []spriteClip `json:"clips"`
}

var xmlEscaper = strings.NewReplacer(
	"&", "&amp;",
	"<", "&lt;",
	">", "&gt;",
	"\"", "&quot;",
	"'", "&apos;",
)

var providerVoicePattern = regexp.MustCompile(`^([a-z]{2,}-[A-Z]{2,})-([^:]+):.+Neural$`)
var shortVoicePattern = regexp.MustCompile(`^([a-z]{2,})-([A-Z]{2,})-(.+Neural)$`)

func escapeXML(text string) string {
	return xmlEscaper.Replace(text)
}

func normalizeVoiceName(voice string) string {
	trimmed := strings.TrimSpace(voice)
	if match := providerVoicePattern.FindStringSubmatch(trimmed); match != nil {
		return normalizeVoiceName(match[1] + "-" + match[2] + "Neural")
	}
	match := shortVoicePattern.FindStringSubmatch(trimmed)
	if match == nil {
		return trimmed
	}
	lang, region, name := match[1], match[2], match[3]
	if strings.Contains(name, "-") {
		parts := strings.Split(name, "-")
		region += "-" + parts[0]
		name = strings.Join(parts[1:], "-")
	}
	return fmt.Sprintf("Microsoft Server Speech Text to Speech Voice (%s-%s, %s)", lang, region, name)
}

func edgeTimestamp(now time.Time) string {
	utc := now.UTC()
	return fmt.Sprintf("%s%03d", utc.Format("20060102T150405"), utc.Nanosecond()/1_000_000)
}

func buildSpriteSSML(words []string, voice, rateLabel string) string {
	escapedWords := make([]string, len(words))
	for index, word := range words {
		escapedWords[index] = escapeXML(word)
	}
	text := strings.Join(escapedWords, ". ") + "."
	return "<speak version='1.0' xmlns='http://www.w3.org/2001/10/synthesis' xml:lang='en-US'>" +
		"<voice name='" + escapeXML(normalizeVoiceName(voice)) + "'>" +
		"<prosody pitch='+0Hz' rate='" + escapeXML(rateLabel) + "' volume='+0%'>" +
		text +
		"</prosody></voice></speak>"
}

func buildSSMLMessage(requestID, ssml string, now time.Time) string {
	return "X-RequestId:" + requestID + "\r\n" +
		"Content-Type:application/ssml+xml\r\n" +
		"X-Timestamp:" + edgeTimestamp(now) + "Z\r\n" +
		"Path:ssml\r\n\r\n" +
		ssml
}

func buildSpeechConfigMessage(now time.Time) string {
	return "X-Timestamp:" + edgeTimestamp(now) + "\r\n" +
		"Content-Type:application/json; charset=utf-8\r\n" +
		"Path:speech.config\r\n\r\n" +
		`{"context":{"synthesis":{"audio":{"metadataoptions":{"sentenceBoundaryEnabled":"false","wordBoundaryEnabled":"true"},"outputFormat":"audio-24khz-48kbitrate-mono-mp3"}}}}` + "\r\n"
}

func parseHeaderLines(headerText string) map[string]string {
	headers := make(map[string]string)
	for _, line := range strings.Split(headerText, "\r\n") {
		colon := strings.Index(line, ":")
		if colon <= 0 {
			continue
		}
		headers[line[:colon]] = strings.TrimSpace(line[colon+1:])
	}
	return headers
}

func parseBinaryAudioFrame(data []byte) (map[string]string, []byte, error) {
	if len(data) < 2 {
		return nil, nil, errors.New("frame binário sem tamanho de cabeçalho")
	}
	headerLength := int(binary.BigEndian.Uint16(data[:2]))
	if len(data) < 2+headerLength {
		return nil, nil, errors.New("frame binário truncado")
	}
	headerText := string(data[2 : 2+headerLength])
	return parseHeaderLines(headerText), data[2+headerLength:], nil
}

type metadataFile struct {
	Metadata []struct {
		Type string `json:"Type"`
		Data struct {
			Offset   int64 `json:"Offset"`
			Duration int64 `json:"Duration"`
			Text     struct {
				Text string `json:"Text"`
			} `json:"text"`
		} `json:"Data"`
	} `json:"Metadata"`
}

func parseMetadataMessage(message string) ([]wordBoundary, error) {
	separator := strings.Index(message, "\r\n\r\n")
	if separator < 0 {
		return nil, errors.New("mensagem metadata sem separador de cabeçalho")
	}
	var payload metadataFile
	if err := json.Unmarshal([]byte(message[separator+4:]), &payload); err != nil {
		return nil, fmt.Errorf("parse metadata JSON: %w", err)
	}
	boundaries := make([]wordBoundary, 0, len(payload.Metadata))
	for _, item := range payload.Metadata {
		switch item.Type {
		case "WordBoundary":
			boundaries = append(boundaries, wordBoundary{
				OffsetTicks:   item.Data.Offset,
				DurationTicks: item.Data.Duration,
				Text:          item.Data.Text.Text,
			})
		case "SessionEnd":
			continue
		default:
			return nil, fmt.Errorf("tipo de metadata desconhecido: %s", item.Type)
		}
	}
	if len(boundaries) == 0 {
		return nil, errors.New("nenhum WordBoundary encontrado na metadata")
	}
	return boundaries, nil
}

func normalizeBoundaryText(text string) string {
	return strings.TrimRight(strings.TrimSpace(text), ".,!?;:")
}

func buildSpriteManifest(words []string, boundaries []wordBoundary, audioFile, voice, rate string) (spriteManifest, error) {
	if len(words) != len(boundaries) {
		return spriteManifest{}, fmt.Errorf("quantidade de palavras (%d) difere de WordBoundaries (%d)", len(words), len(boundaries))
	}
	clips := make([]spriteClip, len(words))
	for index, word := range words {
		boundary := boundaries[index]
		if !strings.EqualFold(normalizeBoundaryText(boundary.Text), word) {
			return spriteManifest{}, fmt.Errorf("boundary %d é %q, esperado %q", index, boundary.Text, word)
		}
		start := float64(boundary.OffsetTicks) / ticksPerSecond
		end := float64(boundary.OffsetTicks+boundary.DurationTicks) / ticksPerSecond
		clips[index] = spriteClip{Word: word, Start: start, End: end}
	}
	return spriteManifest{
		Audio: audioFile,
		Voice: voice,
		Rate:  rate,
		Clips: clips,
	}, nil
}

func concatBytes(chunks [][]byte) []byte {
	total := 0
	for _, chunk := range chunks {
		total += len(chunk)
	}
	merged := make([]byte, 0, total)
	for _, chunk := range chunks {
		merged = append(merged, chunk...)
	}
	return merged
}
