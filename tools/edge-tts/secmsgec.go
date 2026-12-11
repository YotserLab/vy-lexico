package main

import (
	"encoding/binary"
	"encoding/hex"
	"fmt"
	"math"
	"math/bits"
	"strings"
)

const winEpochSeconds = 11644473600
const tokenWindowSeconds = 300

var sha256Initial = [8]uint32{0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19}
var sha256PrefixState = [8]uint32{0xfd9fbea2, 0x91243ce7, 0xbe499094, 0xcd2e1e0a, 0x6c006f49, 0x04bd35ab, 0xfeb0a7e4, 0x03effbd2}
var sha256PrefixSchedule = [14]uint32{0xeb24bf9e, 0x1558691f, 0xa0c09ee2, 0x0cfa32ba, 0xa622ee8c, 0xd1dd9491, 0xc0dd25a0, 0xf9e70ab6, 0xf0c31573, 0x7058ce4e, 0x7188e606, 0x00e5ab33, 0xd258b060, 0x72766564}
var sha256RoundConstants = [64]uint32{0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5, 0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174, 0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da, 0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967, 0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85, 0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070, 0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2}

const sha256Round14Adjustment = uint32(0xc9dc06a7)
const sha256Sigma0Adjustment = uint32(0x059c0b80)
const sha256Sigma1Adjustment = uint32(0x000b92c0)

var cs64Coefficients = [14][2]uint32{
	{0xe82e91b1, 0xb32700d0},
	{0x44de24c6, 0x88dff51d},
	{0x3beb65bc, 0x29514038},
	{0xc89c5933, 0xb328cbdf},
	{0x8d1ec211, 0xd405b4d5},
	{0x314ef5d5, 0x26e55f3c},
	{0xe92491b1, 0x607801c6},
	{0xf0a5b9d5, 0x82b2c1fb},
	{0x06064cf3, 0xfa51a3da},
	{0xda79fa60, 0x207cc464},
	{0xbed20560, 0x3c3c74f3},
	{0x89f9c9f8, 0xd2d14b61},
	{0x35fa38c6, 0xbb04a2c1},
	{0xcb49e3c6, 0xc5626167},
}

const cs64Factor = uint32(0x82893933)
const cs64Adjustment0 = uint32(0xf2f90b1a)
const cs64Adjustment1 = uint32(0x0b1a0000)

func rotr(value uint32, count int) uint32 { return bits.RotateLeft32(value, -count) }
func rol16(value uint32) uint32           { return bits.RotateLeft32(value, 16) }
func sigma0(value uint32) uint32          { return rotr(value, 7) ^ rotr(value, 18) ^ (value >> 3) }
func sigma1(value uint32) uint32          { return rotr(value, 17) ^ rotr(value, 19) ^ (value >> 10) }

func expandSchedule(words []uint32, firstWord int) {
	for index := firstWord; index < 64; index++ {
		words[index] = sigma1(words[index-2]) + words[index-7] + sigma0(words[index-15]) + words[index-16]
	}
}

func roundConstants(firstRound int) []uint32 {
	if firstRound != 14 {
		return sha256RoundConstants[:]
	}
	constants := make([]uint32, 64)
	copy(constants, sha256RoundConstants[:])
	constants[14] = sha256Round14Adjustment
	return constants
}

func compress(state [8]uint32, words []uint32, firstRound int) [8]uint32 {
	constants := roundConstants(firstRound)
	a, b, c, d := state[0], state[1], state[2], state[3]
	e, f, g, h := state[4], state[5], state[6], state[7]
	for index := firstRound; index < 64; index++ {
		t1 := h + (rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25)) + (g ^ (e & (f ^ g))) + constants[index] + words[index]
		t2 := (rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22)) + ((a & b) | (c & (a | b)))
		h = g
		g = f
		f = e
		e = d + t1
		d = c
		c = b
		b = a
		a = t1 + t2
	}
	return [8]uint32{a, b, c, d, e, f, g, h}
}

func prefixBlockState(payload []byte) [8]uint32 {
	words := make([]uint32, 64)
	words[14] = uint32(payload[0])<<16 | uint32(payload[1])<<8 | uint32(payload[2])
	words[15] = uint32(payload[3])<<24 | uint32(payload[4])<<16 | uint32(payload[5])<<8 | uint32(payload[6])
	for index := 16; index < 30; index++ {
		var value uint32
		if index == 16 {
			value = sha256PrefixSchedule[index-16] + (sigma1(words[14]) ^ sha256Sigma1Adjustment)
		} else {
			value = sha256PrefixSchedule[index-16] + sigma1(words[index-2])
		}
		if index >= 21 {
			value += words[index-7]
		}
		if index == 29 {
			value += sigma0(words[14]) ^ sha256Sigma0Adjustment
		}
		words[index] = value
	}
	words[30] = sigma1(words[28]) + words[23] + sigma0(words[15]) + words[14] + sha256Round14Adjustment - sha256RoundConstants[14]
	expandSchedule(words, 31)
	working := compress(sha256PrefixState, words, 14)
	var state [8]uint32
	for index, value := range sha256Initial {
		state[index] = value + working[index]
	}
	return state
}

func sha256Digest(payload []byte) [32]byte {
	if len(payload) < 7 {
		panic("Sec-MS-GEC payload must contain at least seven bytes")
	}
	messageLength := 57 + len(payload)
	zeroPadding := (((55 - messageLength) % 64) + 64) % 64
	tailLength := len(payload) - 7 + 1 + zeroPadding + 8
	tail := make([]byte, tailLength)
	copy(tail, payload[7:])
	tail[len(payload)-7] = 0x80
	bitLength := uint64(messageLength) * 8
	binary.BigEndian.PutUint32(tail[len(tail)-8:], uint32(bitLength>>32))
	binary.BigEndian.PutUint32(tail[len(tail)-4:], uint32(bitLength))
	state := prefixBlockState(payload)
	for offset := 0; offset < len(tail); offset += 64 {
		words := make([]uint32, 64)
		for index := 0; index < 16; index++ {
			words[index] = binary.BigEndian.Uint32(tail[offset+index*4:])
		}
		expandSchedule(words, 16)
		working := compress(state, words, 0)
		for index := range state {
			state[index] += working[index]
		}
	}
	var digest [32]byte
	for index, value := range state {
		binary.BigEndian.PutUint32(digest[index*4:], value)
	}
	return digest
}

func cs64Words(payload []byte) []uint32 {
	byteLength := ((len(payload) + 1 + 7) / 8) * 8
	buffer := make([]byte, byteLength)
	copy(buffer[1:], payload)
	words := make([]uint32, 0, byteLength/4)
	for offset := 0; offset < byteLength; offset += 4 {
		words = append(words, binary.LittleEndian.Uint32(buffer[offset:]))
	}
	return words
}

func cs64Digest(payload []byte, digest [32]byte) (uint32, uint32) {
	keyA := binary.LittleEndian.Uint32(digest[0:]) | 1
	keyB := binary.LittleEndian.Uint32(digest[4:]) | 1
	factors := [2]uint32{keyA * cs64Factor, keyB * cs64Factor}
	terms := make([]uint32, 0, 32)
	offsets := make([]uint32, 0, 32)
	for index, pair := range cs64Coefficients {
		terms = append(terms, pair[0]*factors[index%2])
		offsets = append(offsets, pair[1])
	}
	for index, word := range cs64Words(payload) {
		var term, offset uint32
		if index%2 == 0 {
			term = word * keyA
			offset = rol16(word) * 0xef0569fb
		} else {
			term = word * keyB
			offset = rol16(word) * 0xc31713db
		}
		if index == 0 {
			term += cs64Adjustment0 * factors[0]
			offset += cs64Adjustment1
		}
		terms = append(terms, term)
		offsets = append(offsets, offset)
	}
	var swapAcc, swapLast, state, acc uint32
	for index := 0; index < len(terms); index += 2 {
		x := terms[index]
		y := terms[index+1]
		q := rol16(offsets[index]+x) * 0x76f50f34
		swapAcc += rol16(q)*0xc3efea97 + q
		q = rol16(offsets[index+1]+y) * 0x1881ce3c
		swapLast = rol16(q)*0x35bd1ec9 + q
		swapAcc += swapLast
		state = state*keyA + x
		state = rol16(state) * 0xcf98b111
		state = rol16(state) * 0x87085b9f
		state = rol16(state) * 0x12ceb96d
		state = rol16(state) * 0x257e1d83
		acc += state
		t := state*keyB + y
		t = rol16(t) * 0xa27416f5
		t = rol16(t) * 0xd38396ff
		t = rol16(t) * 0x7c932b89
		state = rol16(t) * 0xbfa49f69
		acc += state
	}
	return swapLast ^ state, swapAcc ^ acc
}

func uppercaseHex(data []byte) string { return strings.ToUpper(hex.EncodeToString(data)) }

func hashSecMsGecPayload(payload string) string {
	payloadBytes := []byte(payload)
	digest := sha256Digest(payloadBytes)
	left, right := cs64Digest(payloadBytes, digest)
	checksum := make([]byte, 8)
	binary.LittleEndian.PutUint32(checksum[0:], left)
	binary.LittleEndian.PutUint32(checksum[4:], right)
	return uppercaseHex(checksum) + "-" + uppercaseHex(digest[:])
}

func generateSecMsGec(trustedClientToken string, unixSeconds float64) string {
	ticks := unixSeconds + winEpochSeconds
	ticks -= math.Mod(ticks, tokenWindowSeconds)
	ticks *= 1e7
	return hashSecMsGecPayload(fmt.Sprintf("%.0f%s", ticks, trustedClientToken))
}
