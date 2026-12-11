package main

import (
	"math"
	"reflect"
	"testing"
	"time"
)

func TestBuildSpriteSSMLUsesSentencePunctuationAndEscapesWords(t *testing.T) {
	got := buildSpriteSSML([]string{"abate", "a&b", "abhor"}, "en-US-AvaMultilingualNeural", "-5%")
	want := "<speak version='1.0' xmlns='http://www.w3.org/2001/10/synthesis' xml:lang='en-US'>" +
		"<voice name='Microsoft Server Speech Text to Speech Voice (en-US, AvaMultilingualNeural)'>" +
		"<prosody pitch='+0Hz' rate='-5%' volume='+0%'>" +
		"abate. a&amp;b. abhor." +
		"</prosody></voice></speak>"
	if got != want {
		t.Fatalf("buildSpriteSSML() mismatch\ngot:  %s\nwant: %s", got, want)
	}
}

func TestBuildSSMLMessageUsesEdgeHeaders(t *testing.T) {
	now := time.Date(2026, 12, 10, 1, 41, 13, 316_000_000, time.UTC)
	got := buildSSMLMessage("0123456789abcdef0123456789abcdef", "<speak>body</speak>", now)
	wantPrefix := "X-RequestId:0123456789abcdef0123456789abcdef\r\n" +
		"Content-Type:application/ssml+xml\r\n" +
		"X-Timestamp:20261210T014113316Z\r\n" +
		"Path:ssml\r\n\r\n<speak>body</speak>"
	if got != wantPrefix {
		t.Fatalf("buildSSMLMessage() = %q, want %q", got, wantPrefix)
	}
}

func TestBuildSpeechConfigMessageEnablesWordBoundary(t *testing.T) {
	now := time.Date(2026, 12, 10, 1, 41, 13, 316_000_000, time.UTC)
	got := buildSpeechConfigMessage(now)
	want := "X-Timestamp:20261210T014113316\r\n" +
		"Content-Type:application/json; charset=utf-8\r\n" +
		"Path:speech.config\r\n\r\n" +
		"{\"context\":{\"synthesis\":{\"audio\":{\"metadataoptions\":{\"sentenceBoundaryEnabled\":\"false\",\"wordBoundaryEnabled\":\"true\"},\"outputFormat\":\"audio-24khz-48kbitrate-mono-mp3\"}}}}\r\n"
	if got != want {
		t.Fatalf("buildSpeechConfigMessage() = %q, want %q", got, want)
	}
}

func TestParseBinaryAudioFrameExtractsHeadersAndBody(t *testing.T) {
	header := "Path:audio\r\nContent-Type:audio/mpeg\r\n"
	frame := []byte{0, byte(len(header))}
	frame = append(frame, []byte(header)...)
	frame = append(frame, 1, 2, 3)

	headers, body, err := parseBinaryAudioFrame(frame)
	if err != nil {
		t.Fatal(err)
	}
	if headers["Path"] != "audio" || headers["Content-Type"] != "audio/mpeg" {
		t.Fatalf("unexpected headers: %#v", headers)
	}
	if !reflect.DeepEqual(body, []byte{1, 2, 3}) {
		t.Fatalf("body = %#v", body)
	}
}

func TestParseMetadataMessageExtractsWordBoundary(t *testing.T) {
	message := "X-Timestamp:x\r\n" +
		"Content-Type:application/json; charset=utf-8\r\n" +
		"Path:audio.metadata\r\n\r\n" +
		`{"Metadata":[{"Type":"WordBoundary","Data":{"Offset":1000000,"Duration":500000,"text":{"Text":"abate"}}}]}`
	boundaries, err := parseMetadataMessage(message)
	if err != nil {
		t.Fatal(err)
	}
	want := []wordBoundary{{OffsetTicks: 1_000_000, DurationTicks: 500_000, Text: "abate"}}
	if !reflect.DeepEqual(boundaries, want) {
		t.Fatalf("parseMetadataMessage() = %#v, want %#v", boundaries, want)
	}
}

func TestBuildSpriteManifestMapsWordsToSeconds(t *testing.T) {
	manifest, err := buildSpriteManifest(
		[]string{"abate", "abhor"},
		[]wordBoundary{
			{OffsetTicks: 1_000_000, DurationTicks: 500_000, Text: "abate"},
			{OffsetTicks: 4_000_000, DurationTicks: 700_000, Text: "abhor"},
		},
		"basic-001.mp3",
		"en-US-AvaMultilingualNeural",
		"-5%",
	)
	if err != nil {
		t.Fatal(err)
	}
	if len(manifest.Clips) != 2 {
		t.Fatalf("clips len = %d", len(manifest.Clips))
	}
	if math.Abs(manifest.Clips[0].Start-0.1) > 1e-9 || math.Abs(manifest.Clips[0].End-0.15) > 1e-9 {
		t.Fatalf("first clip wrong: %#v", manifest.Clips[0])
	}
	if manifest.Audio != "basic-001.mp3" || manifest.Voice != "en-US-AvaMultilingualNeural" || manifest.Rate != "-5%" {
		t.Fatalf("manifest metadata wrong: %#v", manifest)
	}
}

func TestBuildSpriteManifestIgnoresSentencePunctuationInBoundaryText(t *testing.T) {
	manifest, err := buildSpriteManifest(
		[]string{"ant", "apple"},
		[]wordBoundary{
			{OffsetTicks: 1_000_000, DurationTicks: 500_000, Text: "ant."},
			{OffsetTicks: 2_000_000, DurationTicks: 600_000, Text: "apple."},
		},
		"basic-001.mp3",
		"en-US-AvaMultilingualNeural",
		"-5%",
	)
	if err != nil {
		t.Fatal(err)
	}
	if manifest.Clips[0].Word != "ant" || manifest.Clips[1].Word != "apple" {
		t.Fatalf("clips wrong: %#v", manifest.Clips)
	}
}
