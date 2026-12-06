package main

import (
	"crypto/tls"
	"crypto/x509"
	"encoding/pem"
	"errors"
	"strings"
	"testing"
	"time"
)

func TestRealTLSRefusesSyntheticManufacturerBeforeAppCommands(t *testing.T) {
	key, root, _ := syntheticAuthority(t)
	pair, e := tls.X509KeyPair(pem.EncodeToMemory(&pem.Block{Type: "CERTIFICATE", Bytes: root.Raw}), pem.EncodeToMemory(&pem.Block{Type: "RSA PRIVATE KEY", Bytes: x509.MarshalPKCS1PrivateKey(key)}))
	if e != nil {
		t.Fatal(e)
	}
	listener, e := tls.Listen("tcp", "127.0.0.1:0", &tls.Config{Certificates: []tls.Certificate{pair}, MinVersion: tls.VersionTLS12})
	if e != nil {
		t.Fatal(e)
	}
	defer listener.Close()
	serverResult := make(chan error, 1)
	go func() {
		conn, e := listener.Accept()
		if e != nil {
			serverResult <- e
			return
		}
		defer conn.Close()
		_ = conn.SetDeadline(time.Now().Add(3 * time.Second))
		request, e := readEnvelope(conn)
		if e != nil {
			serverResult <- e
			return
		}
		if request.Source != "sender-0" || request.Namespace != nsAuth {
			serverResult <- errors.New("wrong authentication routing")
			return
		}
		fields, e := parseProto(request.Binary)
		if e != nil {
			serverResult <- e
			return
		}
		challenge, e := parseProto(bytesField(fields, 1))
		if e != nil || intField(challenge, 3, 0) != 1 {
			serverResult <- errors.New("missing SHA-256 challenge")
			return
		}
		response, _, _ := syntheticResponse(t, key, root, bytesField(challenge, 2), root.Raw, false, time.Now().Add(time.Minute))
		reply, e := encodeEnvelope(castEnvelope{Source: "receiver-0", Destination: "sender-0", Namespace: nsAuth, Binary: appendBytes(nil, 2, response)})
		if e == nil {
			_, e = conn.Write(reply)
		}
		if e != nil {
			serverResult <- e
			return
		}
		if _, e = readEnvelope(conn); e == nil {
			serverResult <- errors.New("application command was sent before factory authentication")
			return
		}
		serverResult <- nil
	}()
	client, e := tls.Dial("tcp", listener.Addr().String(), &tls.Config{InsecureSkipVerify: true, MinVersion: tls.VersionTLS12})
	if e != nil {
		t.Fatal(e)
	}
	_ = client.SetDeadline(time.Now().Add(3 * time.Second))
	_, e = authenticate(client, "sender-0", "")
	_ = client.Close()
	if e == nil || !strings.Contains(e.Error(), "not trusted") {
		t.Fatalf("synthetic manufacturer should be refused: %v", e)
	}
	if e = <-serverResult; e != nil {
		t.Fatal(e)
	}
}
