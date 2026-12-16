package main

import (
	"bytes"
	"crypto"
	"crypto/rand"
	"crypto/rsa"
	"crypto/sha256"
	"crypto/tls"
	"crypto/x509"
	_ "embed"
	"encoding/hex"
	"errors"
	"fmt"
	"time"
)

// Public Cast trust anchors from Chromium/Open Screen; no system or supplied trust roots.
//
//go:embed roots/cast-root.pem
var castRoot []byte

//go:embed roots/eureka-root.pem
var eurekaRoot []byte

//go:embed roots/crl-root.pem
var crlRoot []byte

func factoryRoots() *x509.CertPool {
	p := x509.NewCertPool()
	if !p.AppendCertsFromPEM(castRoot) || !p.AppendCertsFromPEM(eurekaRoot) {
		panic("invalid built-in Cast roots")
	}
	return p
}
func revocationRoots() *x509.CertPool {
	p := x509.NewCertPool()
	if !p.AppendCertsFromPEM(crlRoot) {
		panic("invalid built-in CRL root")
	}
	return p
}
func verifyDevice(response, nonce, tlsDER []byte, roots, crlRoots *x509.CertPool, now time.Time) (string, error) {
	fields, err := parseProto(response)
	if err != nil {
		return "", err
	}
	if !bytes.Equal(bytesField(fields, 5), nonce) || len(nonce) != 16 {
		return "", errors.New("Cast authentication nonce mismatch")
	}
	if intField(fields, 6, 0) != 1 || intField(fields, 4, 1) != 1 {
		return "", errors.New("Cast receiver does not support required SHA-256 authentication")
	}
	leaf, err := x509.ParseCertificate(bytesField(fields, 2))
	if err != nil {
		return "", errors.New("invalid Cast device certificate")
	}
	intermediates := x509.NewCertPool()
	count := 0
	for _, f := range fields {
		if f.number == 3 && f.wire == 2 {
			count++
			if count > 8 {
				return "", errors.New("too many Cast intermediates")
			}
			cert, e := x509.ParseCertificate(f.data)
			if e != nil {
				return "", e
			}
			intermediates.AddCert(cert)
		}
	}
	paths, err := leaf.Verify(x509.VerifyOptions{Roots: roots, Intermediates: intermediates, CurrentTime: now, KeyUsages: []x509.ExtKeyUsage{x509.ExtKeyUsageClientAuth}})
	if err != nil {
		return "", fmt.Errorf("Cast manufacturer certificate is not trusted: %w", err)
	}
	// Audio-only devices cannot receive the lyric/chord video feed.
	for _, cert := range paths[0] {
		for _, oid := range cert.Policies {
			if oid.String() == "1.3.6.1.4.1.11129.2.5.2" {
				return "", errors.New("this Cast receiver is audio-only")
			}
		}
		for _, oid := range cert.PolicyIdentifiers {
			if oid.String() == "1.3.6.1.4.1.11129.2.5.2" {
				return "", errors.New("this Cast receiver is audio-only")
			}
		}
	}
	key, ok := leaf.PublicKey.(*rsa.PublicKey)
	if !ok || key.N.BitLen() < 2048 {
		return "", errors.New("unsupported Cast authentication key")
	}
	signatureInput := append(append([]byte{}, nonce...), tlsDER...)
	digest := sha256.Sum256(signatureInput)
	if rsa.VerifyPKCS1v15(key, crypto.SHA256, digest[:], bytesField(fields, 1)) != nil {
		return "", errors.New("Cast receiver did not prove ownership of this TLS connection")
	}
	if crl := bytesField(fields, 7); len(crl) > 0 {
		if err = checkRevocation(crl, paths[0], crlRoots, now); err != nil {
			return "", err
		}
	}
	fingerprint := sha256.Sum256(leaf.Raw)
	return hex.EncodeToString(fingerprint[:]), nil
}
func authenticate(conn *tls.Conn, source, expected string) (string, error) {
	state := conn.ConnectionState()
	if len(state.PeerCertificates) < 1 || len(state.PeerCertificates) > 4 {
		return "", errors.New("missing Cast TLS certificate")
	}
	peer := state.PeerCertificates[0]
	now := time.Now()
	if now.Before(peer.NotBefore) || now.After(peer.NotAfter) || peer.NotAfter.After(now.Add(4*24*time.Hour)) {
		return "", errors.New("invalid Cast TLS certificate lifetime; check the receiver and computer clocks")
	}
	nonce := make([]byte, 16)
	if _, err := rand.Read(nonce); err != nil {
		return "", err
	}
	challenge := appendInt(nil, 1, 1)
	challenge = appendBytes(challenge, 2, nonce)
	challenge = appendInt(challenge, 3, 1)
	frame, err := encodeEnvelope(castEnvelope{Source: source, Destination: "receiver-0", Namespace: nsAuth, Binary: appendBytes(nil, 1, challenge)})
	if err != nil {
		return "", err
	}
	if _, err = conn.Write(frame); err != nil {
		return "", err
	}
	reply, err := readEnvelope(conn)
	if err != nil {
		return "", err
	}
	if reply.Namespace != nsAuth || reply.Source != "receiver-0" || (reply.Destination != source && reply.Destination != "*") {
		return "", errors.New("unexpected Cast authentication response")
	}
	fields, err := parseProto(reply.Binary)
	if err != nil {
		return "", err
	}
	if bytesField(fields, 3) != nil {
		return "", errors.New("Cast receiver refused authentication")
	}
	fingerprint, err := verifyDevice(bytesField(fields, 2), nonce, peer.Raw, factoryRoots(), revocationRoots(), now)
	if err != nil {
		return "", err
	}
	if expected != "" && fingerprint != expected {
		return "", errors.New("this receiver’s factory identity changed; verify the TV before forgetting its saved identity")
	}
	return fingerprint, nil
}
func checkRevocation(data []byte, chain []*x509.Certificate, roots *x509.CertPool, now time.Time) error {
	bundle, err := parseProto(data)
	if err != nil {
		return err
	}
	var list []protoField
	for _, item := range bundle {
		if item.number != 1 || item.wire != 2 {
			continue
		}
		crl, e := parseProto(item.data)
		if e != nil {
			continue
		}
		tbs := bytesField(crl, 1)
		fields, e := parseProto(tbs)
		if e != nil || intField(fields, 1, 0) != 0 {
			continue
		}
		signer, e := x509.ParseCertificate(bytesField(crl, 2))
		if e != nil {
			continue
		}
		if _, e = signer.Verify(x509.VerifyOptions{Roots: roots, CurrentTime: now, KeyUsages: []x509.ExtKeyUsage{x509.ExtKeyUsageAny}}); e != nil {
			continue
		}
		key, ok := signer.PublicKey.(*rsa.PublicKey)
		digest := sha256.Sum256(tbs)
		if !ok || rsa.VerifyPKCS1v15(key, crypto.SHA256, digest[:], bytesField(crl, 3)) != nil {
			continue
		}
		first, last := intField(fields, 2, ^uint64(0)), intField(fields, 3, 0)
		if first > uint64(now.Unix()) || last < uint64(now.Unix()) || last < first {
			continue
		}
		list = fields
		break
	}
	if list == nil {
		return errors.New("Cast receiver supplied an invalid or expired revocation list")
	}
	for i, cert := range chain {
		hash := sha256.Sum256(cert.RawSubjectPublicKeyInfo)
		for _, f := range list {
			if f.number == 4 && f.wire == 2 && bytes.Equal(f.data, hash[:]) {
				return errors.New("Cast manufacturer certificate has been revoked")
			}
			if f.number == 5 && f.wire == 2 {
				fields, e := parseProto(f.data)
				if e != nil {
					return e
				}
				first, last := intField(fields, 2, 0), intField(fields, 3, 0)
				if last < first {
					return errors.New("invalid Cast revocation range")
				}
				if i > 0 && bytes.Equal(bytesField(fields, 1), hash[:]) && chain[i-1].SerialNumber.Sign() > 0 && chain[i-1].SerialNumber.IsUint64() {
					serial := chain[i-1].SerialNumber.Uint64()
					if serial >= first && serial <= last {
						return errors.New("Cast device certificate has been revoked")
					}
				}
			}
		}
	}
	return nil
}
