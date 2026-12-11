package main

import "testing"

func TestHashSecMsGecPayloadMatchesTypeScriptVector(t *testing.T) {
	got := hashSecMsGecPayload("1328029440000000006A5AA1D4EAFF4E9FB37E23D68491D6F4")
	want := "AA3ACF7A76A1DF34-95F4128F314D8555CC011C2D6B4609D584F13148E66AE00EC9CF71362752FF18"
	if got != want {
		t.Fatalf("hashSecMsGecPayload() = %s, want %s", got, want)
	}
}

func TestGenerateSecMsGecMatchesTypeScriptVector(t *testing.T) {
	got := generateSecMsGec("6A5AA1D4EAFF4E9FB37E23D68491D6F4", 1_700_000_000)
	want := "2CD23A2CA0B2595A-F3C846C370E05F9CC83ACC5F995C5F5D87A4D0F14CE8936A0F902E64099E38A2"
	if got != want {
		t.Fatalf("generateSecMsGec() = %s, want %s", got, want)
	}
}
