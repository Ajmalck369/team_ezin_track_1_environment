# Cellular transport and server contract

1. Install a compatible modem/HAT/router and its manufacturer's Linux drivers. Provide an adequate power supply. A SIM by itself cannot connect to a Pi GPIO header.
2. Insert the activated IoT SIM. Obtain the correct APN and credentials/private network requirements from your service provider. Configure the connection using the modem manufacturer's instructions or the supported OS connection manager.
3. Confirm DNS, clock synchronization and an outbound HTTPS connection on the Pi. Some IoT plans use private APNs and cannot reach a public server directly.
4. Configure the gateway endpoint and device token. The uploader is network-independent and uses the OS default route (cellular, Ethernet or Wi-Fi).

## API

POST /api/telemetry with Content-Type application/json, Authorization: Bearer DEVICE_TOKEN and Idempotency-Key equal to packet_id. Payload includes packet_id (UUID), device_id, timestamp (Unix seconds), mode=hardware, readings and incidents. Each reading has value (number or null), unit, source and status. Errors remain explicit. A receiver must store durably before returning 2xx and deduplicate retries by packet_id.

GET /api/latest on the included receiver returns the most recently received packet and requires the same token. It is a development receiver with a single device token, not a multi-tenant API.

## Included receiver

On a server, run:

```bash
export SENTINEL_TOKEN='YOUR_DEVICE_TOKEN'
python server/receiver.py --host 127.0.0.1 --port 8090 --database telemetry.sqlite
```

Place it behind a properly configured HTTPS reverse proxy and configure the gateway with that HTTPS /api/telemetry URL. The receiver itself binds to loopback using HTTP by default; do not expose it without TLS. A trusted tunnel can also provide the HTTPS endpoint. Configure request limits and access controls at the proxy. This code is not a Cloudflare Worker and cannot run on static Pages. It can run on a Python-capable server or VM.

The server stores JSON packets in SQLite with primary-key deduplication and refuses unauthenticated requests. It accepts at most 256 KB per packet. Implement provisioning, per-device token rotation, rate limits and retention before production. Do not use this token in a publicly downloadable React bundle.

The local gateway stores up to 100 recent incidents per packet; incident acknowledgements/resolutions appear in the next queued sample. The server does not send commands back to the Pi.
