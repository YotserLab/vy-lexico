package main

import (
	"context"
	"crypto/rand"
	"encoding/hex"
	"errors"
	"fmt"
	"net/http"
	"net/url"
	"strings"
	"time"

	"github.com/coder/websocket"
)

const trustedClientToken = "6A5AA1D4EAFF4E9FB37E23D68491D6F4"
const chromiumFullVersion = "143.0.3650.75"
const secMsGecVersion = "2-" + chromiumFullVersion
const chromiumMajorVersion = "143"
const synthesisWSSURL = "wss://speech.platform.bing.com/consumer/speech/synthesize/readaloud/edge/v1"

type synthesisResult struct {
	Audio      []byte
	Boundaries []wordBoundary
}

func randomHex(bytesLen int, uppercase bool) (string, error) {
	buffer := make([]byte, bytesLen)
	if _, err := rand.Read(buffer); err != nil {
		return "", err
	}
	encoded := hex.EncodeToString(buffer)
	if uppercase {
		return strings.ToUpper(encoded), nil
	}
	return encoded, nil
}

func buildSynthesisURL(connectionID string, unixSeconds float64) string {
	u, _ := url.Parse(synthesisWSSURL)
	query := u.Query()
	query.Set("TrustedClientToken", trustedClientToken)
	query.Set("Sec-MS-GEC", generateSecMsGec(trustedClientToken, unixSeconds))
	query.Set("Sec-MS-GEC-Version", secMsGecVersion)
	query.Set("ConnectionId", connectionID)
	u.RawQuery = query.Encode()
	return u.String()
}

func edgeHeaders(muid string) http.Header {
	headers := http.Header{}
	headers.Set("User-Agent", "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/"+chromiumMajorVersion+".0.0.0 Safari/537.36 Edg/"+chromiumMajorVersion+".0.0.0")
	headers.Set("Accept-Language", "en-US,en;q=0.9")
	headers.Set("Pragma", "no-cache")
	headers.Set("Cache-Control", "no-cache")
	headers.Set("Cookie", "muid="+muid+";")
	return headers
}

func parseTextMessageHeaders(data []byte) map[string]string {
	message := string(data)
	separator := strings.Index(message, "\r\n\r\n")
	if separator >= 0 {
		message = message[:separator]
	}
	return parseHeaderLines(message)
}

func synthesizeSprite(ctx context.Context, words []string, voice, rateLabel string) (*synthesisResult, error) {
	if len(words) == 0 {
		return nil, errors.New("nenhuma palavra para sintetizar")
	}

	connectionID, err := randomHex(16, false)
	if err != nil {
		return nil, fmt.Errorf("gerar connection id: %w", err)
	}
	requestID, err := randomHex(16, false)
	if err != nil {
		return nil, fmt.Errorf("gerar request id: %w", err)
	}
	muid, err := randomHex(16, true)
	if err != nil {
		return nil, fmt.Errorf("gerar muid: %w", err)
	}

	synthesisURL := buildSynthesisURL(connectionID, float64(time.Now().UnixMilli())/1000)
	conn, response, err := websocket.Dial(ctx, synthesisURL, &websocket.DialOptions{
		HTTPHeader:      edgeHeaders(muid),
		CompressionMode: websocket.CompressionNoContextTakeover,
	})
	if err != nil {
		if response != nil {
			return nil, fmt.Errorf("handshake websocket Edge TTS: HTTP %s: %w", response.Status, err)
		}
		return nil, fmt.Errorf("handshake websocket Edge TTS: %w", err)
	}
	defer func() {
		_ = conn.Close(websocket.StatusInternalError, "encerramento deferido")
	}()
	conn.SetReadLimit(16 << 20)

	now := time.Now().UTC()
	if err := conn.Write(ctx, websocket.MessageText, []byte(buildSpeechConfigMessage(now))); err != nil {
		return nil, fmt.Errorf("enviar speech.config: %w", err)
	}
	ssml := buildSpriteSSML(words, voice, rateLabel)
	if err := conn.Write(ctx, websocket.MessageText, []byte(buildSSMLMessage(requestID, ssml, now))); err != nil {
		return nil, fmt.Errorf("enviar ssml: %w", err)
	}

	audioChunks := make([][]byte, 0, 128)
	boundaries := make([]wordBoundary, 0, len(words))
	audioReceived := false
	turnEnded := false

	for !turnEnded {
		messageType, data, err := conn.Read(ctx)
		if err != nil {
			return nil, fmt.Errorf("ler websocket Edge TTS: %w", err)
		}

		switch messageType {
		case websocket.MessageText:
			headers := parseTextMessageHeaders(data)
			switch headers["Path"] {
			case "audio.metadata":
				parsed, err := parseMetadataMessage(string(data))
				if err != nil {
					return nil, err
				}
				boundaries = append(boundaries, parsed...)
			case "turn.end":
				turnEnded = true
			case "response", "turn.start":
				// Mensagens normais do protocolo.
			default:
				return nil, fmt.Errorf("path de texto inesperado: %q", headers["Path"])
			}
		case websocket.MessageBinary:
			headers, body, err := parseBinaryAudioFrame(data)
			if err != nil {
				return nil, err
			}
			if headers["Path"] != "audio" {
				return nil, fmt.Errorf("frame binário inesperado com Path %q", headers["Path"])
			}
			contentType := headers["Content-Type"]
			if contentType == "" {
				if len(body) == 0 {
					continue
				}
				return nil, errors.New("frame binário sem Content-Type, mas com dados")
			}
			if contentType != "audio/mpeg" {
				return nil, fmt.Errorf("Content-Type de áudio inesperado: %q", contentType)
			}
			if len(body) == 0 {
				return nil, errors.New("frame de áudio vazio")
			}
			audioReceived = true
			audioChunks = append(audioChunks, append([]byte(nil), body...))
		default:
			return nil, fmt.Errorf("tipo de mensagem websocket inesperado: %v", messageType)
		}
	}

	_ = conn.Close(websocket.StatusNormalClosure, "done")
	if !audioReceived {
		return nil, errors.New("Edge TTS terminou sem enviar áudio")
	}
	return &synthesisResult{
		Audio:      concatBytes(audioChunks),
		Boundaries: boundaries,
	}, nil
}
