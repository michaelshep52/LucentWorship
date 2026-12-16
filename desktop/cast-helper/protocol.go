package main

import (
	"encoding/binary"
	"encoding/json"
	"errors"
	"fmt"
	"io"
)

const maxMessage = 256 * 1024
const nsAuth = "urn:x-cast:com.google.cast.tp.deviceauth"
const nsConnection = "urn:x-cast:com.google.cast.tp.connection"
const nsHeartbeat = "urn:x-cast:com.google.cast.tp.heartbeat"
const nsReceiver = "urn:x-cast:com.google.cast.receiver"
const nsMedia = "urn:x-cast:com.google.cast.media"

type protoField struct {
	number int
	wire   int
	value  uint64
	data   []byte
}

func parseProto(data []byte) ([]protoField, error) {
	if len(data) > maxMessage {
		return nil, errors.New("oversized protocol message")
	}
	var fields []protoField
	for len(data) > 0 {
		tag, n := binary.Uvarint(data)
		if n <= 0 || tag>>3 == 0 || len(fields) >= 2048 {
			return nil, errors.New("invalid protocol field")
		}
		data = data[n:]
		f := protoField{number: int(tag >> 3), wire: int(tag & 7)}
		switch f.wire {
		case 0:
			f.value, n = binary.Uvarint(data)
			if n <= 0 {
				return nil, errors.New("invalid protocol integer")
			}
			data = data[n:]
		case 2:
			size, m := binary.Uvarint(data)
			if m <= 0 || size > uint64(len(data)-m) {
				return nil, errors.New("invalid protocol bytes")
			}
			data = data[m:]
			f.data = data[:int(size)]
			data = data[int(size):]
		case 1:
			if len(data) < 8 {
				return nil, io.ErrUnexpectedEOF
			}
			f.data = data[:8]
			data = data[8:]
		case 5:
			if len(data) < 4 {
				return nil, io.ErrUnexpectedEOF
			}
			f.data = data[:4]
			data = data[4:]
		default:
			return nil, errors.New("unsupported protocol field")
		}
		fields = append(fields, f)
	}
	return fields, nil
}
func bytesField(fields []protoField, n int) []byte {
	for _, f := range fields {
		if f.number == n && f.wire == 2 {
			return f.data
		}
	}
	return nil
}
func intField(fields []protoField, n int, defaultValue uint64) uint64 {
	for _, f := range fields {
		if f.number == n && f.wire == 0 {
			return f.value
		}
	}
	return defaultValue
}
func appendInt(out []byte, n int, value uint64) []byte {
	out = binary.AppendUvarint(out, uint64(n<<3))
	return binary.AppendUvarint(out, value)
}
func appendBytes(out []byte, n int, value []byte) []byte {
	out = binary.AppendUvarint(out, uint64(n<<3|2))
	out = binary.AppendUvarint(out, uint64(len(value)))
	return append(out, value...)
}

type castEnvelope struct {
	Source      string
	Destination string
	Namespace   string
	Binary      []byte
	Payload     json.RawMessage
}

func encodeEnvelope(e castEnvelope) ([]byte, error) {
	var out []byte
	out = appendInt(out, 1, 0)
	out = appendBytes(out, 2, []byte(e.Source))
	out = appendBytes(out, 3, []byte(e.Destination))
	out = appendBytes(out, 4, []byte(e.Namespace))
	if e.Binary != nil {
		out = appendInt(out, 5, 1)
		out = appendBytes(out, 7, e.Binary)
	} else {
		out = appendInt(out, 5, 0)
		out = appendBytes(out, 6, e.Payload)
	}
	if len(out) > maxMessage {
		return nil, errors.New("oversized Cast envelope")
	}
	frame := make([]byte, 4, len(out)+4)
	binary.BigEndian.PutUint32(frame, uint32(len(out)))
	return append(frame, out...), nil
}
func readEnvelope(reader io.Reader) (castEnvelope, error) {
	var e castEnvelope
	header := make([]byte, 4)
	if _, err := io.ReadFull(reader, header); err != nil {
		return e, err
	}
	size := binary.BigEndian.Uint32(header)
	if size < 1 || size > maxMessage {
		return e, errors.New("invalid Cast envelope size")
	}
	data := make([]byte, size)
	if _, err := io.ReadFull(reader, data); err != nil {
		return e, err
	}
	fields, err := parseProto(data)
	if err != nil {
		return e, err
	}
	if intField(fields, 1, 99) != 0 {
		return e, errors.New("unsupported Cast protocol")
	}
	e.Source = string(bytesField(fields, 2))
	e.Destination = string(bytesField(fields, 3))
	e.Namespace = string(bytesField(fields, 4))
	if len(e.Source) > 256 || len(e.Destination) > 256 || len(e.Namespace) > 256 {
		return e, errors.New("invalid Cast routing")
	}
	switch intField(fields, 5, 99) {
	case 0:
		e.Payload = bytesField(fields, 6)
		if !json.Valid(e.Payload) {
			return e, errors.New("invalid Cast JSON")
		}
	case 1:
		e.Binary = bytesField(fields, 7)
	default:
		return e, fmt.Errorf("invalid Cast payload type")
	}
	return e, nil
}
