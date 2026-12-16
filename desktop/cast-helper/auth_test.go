package main

import (
	"bytes"
	"crypto"
	"crypto/rand"
	"crypto/rsa"
	"crypto/sha256"
	"crypto/x509"
	"crypto/x509/pkix"
	"math/big"
	"testing"
	"time"
)

func syntheticAuthority(t *testing.T) (*rsa.PrivateKey, *x509.Certificate, *x509.CertPool) {
	t.Helper()
	key, e := rsa.GenerateKey(rand.Reader, 2048)
	if e != nil {
		t.Fatal(e)
	}
	now := time.Now()
	template := &x509.Certificate{SerialNumber: big.NewInt(1), Subject: pkix.Name{CommonName: "Synthetic test only"}, NotBefore: now.Add(-time.Hour), NotAfter: now.Add(time.Hour), IsCA: true, BasicConstraintsValid: true, KeyUsage: x509.KeyUsageCertSign | x509.KeyUsageDigitalSignature}
	der, e := x509.CreateCertificate(rand.Reader, template, template, &key.PublicKey, key)
	if e != nil {
		t.Fatal(e)
	}
	cert, e := x509.ParseCertificate(der)
	if e != nil {
		t.Fatal(e)
	}
	pool := x509.NewCertPool()
	pool.AddCert(cert)
	return key, cert, pool
}
func syntheticResponse(t *testing.T, rootKey *rsa.PrivateKey, root *x509.Certificate, nonce, tls []byte, audio bool, expiry time.Time) ([]byte, *x509.Certificate, *rsa.PrivateKey) {
	t.Helper()
	key, _ := rsa.GenerateKey(rand.Reader, 2048)
	template := &x509.Certificate{SerialNumber: big.NewInt(55), Subject: pkix.Name{CommonName: "Synthetic receiver"}, NotBefore: time.Now().Add(-time.Hour), NotAfter: expiry, KeyUsage: x509.KeyUsageDigitalSignature, ExtKeyUsage: []x509.ExtKeyUsage{x509.ExtKeyUsageClientAuth}, BasicConstraintsValid: true}
	if audio {
		oid, _ := x509.ParseOID("1.3.6.1.4.1.11129.2.5.2")
		template.Policies = []x509.OID{oid}
	}
	der, e := x509.CreateCertificate(rand.Reader, template, root, &key.PublicKey, rootKey)
	if e != nil {
		t.Fatal(e)
	}
	cert, _ := x509.ParseCertificate(der)
	digest := sha256.Sum256(append(append([]byte{}, nonce...), tls...))
	signature, e := rsa.SignPKCS1v15(rand.Reader, key, crypto.SHA256, digest[:])
	if e != nil {
		t.Fatal(e)
	}
	response := appendBytes(nil, 1, signature)
	response = appendBytes(response, 2, der)
	response = appendBytes(response, 5, nonce)
	response = appendInt(response, 6, 1)
	return response, cert, key
}
func TestManufacturerAuthentication(t *testing.T) {
	key, root, pool := syntheticAuthority(t)
	nonce := bytes.Repeat([]byte{3}, 16)
	tls := []byte("synthetic current TLS certificate")
	response, _, _ := syntheticResponse(t, key, root, nonce, tls, false, time.Now().Add(time.Minute))
	if fingerprint, e := verifyDevice(response, nonce, tls, pool, pool, time.Now()); e != nil || len(fingerprint) != 64 {
		t.Fatalf("valid identity: %v", e)
	}
	cases := []struct {
		name                 string
		response, nonce, tls []byte
		roots                *x509.CertPool
	}{{"unknown manufacturer", response, nonce, tls, factoryRoots()}, {"replayed nonce", response, bytes.Repeat([]byte{4}, 16), tls, pool}, {"different TLS connection", response, nonce, []byte("other TLS"), pool}, {"tampered signature", append([]byte{}, response...), nonce, tls, pool}}
	cases[3].response[8] ^= 1
	for _, test := range cases {
		t.Run(test.name, func(t *testing.T) {
			if _, e := verifyDevice(test.response, test.nonce, test.tls, test.roots, pool, time.Now()); e == nil {
				t.Fatal("untrusted receiver accepted")
			}
		})
	}
	audio, _, _ := syntheticResponse(t, key, root, nonce, tls, true, time.Now().Add(time.Minute))
	if _, e := verifyDevice(audio, nonce, tls, pool, pool, time.Now()); e == nil {
		t.Fatal("audio-only accepted")
	}
	expired, _, _ := syntheticResponse(t, key, root, nonce, tls, false, time.Now().Add(-time.Minute))
	if _, e := verifyDevice(expired, nonce, tls, pool, pool, time.Now()); e == nil {
		t.Fatal("expired accepted")
	}
	if _, e := verifyDevice(appendBytes(response, 7, []byte("bad CRL")), nonce, tls, pool, pool, time.Now()); e == nil {
		t.Fatal("invalid CRL accepted")
	}
}
func TestRevokedCredentials(t *testing.T) {
	key, root, pool := syntheticAuthority(t)
	nonce := bytes.Repeat([]byte{1}, 16)
	tls := []byte("TLS")
	response, device, _ := syntheticResponse(t, key, root, nonce, tls, false, time.Now().Add(time.Minute))
	now := time.Now()
	tbs := appendInt(nil, 2, uint64(now.Add(-time.Minute).Unix()))
	tbs = appendInt(tbs, 3, uint64(now.Add(time.Minute).Unix()))
	hash := sha256.Sum256(device.RawSubjectPublicKeyInfo)
	tbs = appendBytes(tbs, 4, hash[:])
	digest := sha256.Sum256(tbs)
	signature, _ := rsa.SignPKCS1v15(rand.Reader, key, crypto.SHA256, digest[:])
	crl := appendBytes(nil, 1, tbs)
	crl = appendBytes(crl, 2, root.Raw)
	crl = appendBytes(crl, 3, signature)
	bundle := appendBytes(nil, 1, crl)
	if _, e := verifyDevice(appendBytes(response, 7, bundle), nonce, tls, pool, pool, now); e == nil {
		t.Fatal("revoked device accepted")
	}
}
func TestProtocolAndURLBounds(t *testing.T) {
	for _, data := range [][]byte{{255, 255, 255, 255, 255, 255, 255, 255, 255, 255, 255}, {50, 100, 65}, make([]byte, maxMessage+1)} {
		if _, e := parseProto(data); e == nil {
			t.Fatal("malformed protobuf accepted")
		}
	}
	valid := "http://192.168.1.4:47835/cast/" + string(bytes.Repeat([]byte{'a'}, 64)) + "/live.m3u8"
	if !allowedMediaURL(valid) {
		t.Fatal("valid local media rejected")
	}
	for _, bad := range []string{"https://example.com/local-library", "http://127.0.0.1:47835/cast/x/live.m3u8", valid + "?token=secret", valid + "#operator", "http://192.168.1.1:80/local-library"} {
		if allowedMediaURL(bad) {
			t.Fatal("invalid media URL accepted")
		}
	}
}

// Binary framing rejects malformed lengths before allocation.
func TestBoundedEnvelopeRoundTrip(t *testing.T) {
	payload := []byte(`{"type":"GET_STATUS","requestId":1}`)
	frame, e := encodeEnvelope(castEnvelope{Source: "sender-0", Destination: "receiver-0", Namespace: nsReceiver, Payload: payload})
	if e != nil {
		t.Fatal(e)
	}
	decoded, e := readEnvelope(bytes.NewReader(frame))
	if e != nil || decoded.Source != "sender-0" || !bytes.Equal(decoded.Payload, payload) {
		t.Fatalf("bad envelope: %v", e)
	}
	for _, data := range [][]byte{{0, 4, 0, 1}, {0, 0, 0, 0}, frame[:len(frame)-1]} {
		if _, e := readEnvelope(bytes.NewReader(data)); e == nil {
			t.Fatal("truncated/oversized frame accepted")
		}
	}
}
