"""HTTPS over the OS network connection, including a configured cellular modem."""

import json, os, urllib.request, urllib.parse


class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *args, **kwargs):
        return None


class Uplink:
    def __init__(self, config):
        self.config = config
        self.opener = urllib.request.build_opener(NoRedirect)

    def send(self, packet):
        url = self.config.get("url", "")
        parts = urllib.parse.urlparse(url)
        if (
            parts.scheme != "https"
            or not parts.hostname
            or parts.username
            or parts.password
        ):
            raise ValueError("Configure an HTTPS ingestion URL without credentials")
        token = os.environ.get(self.config.get("token_env", "SENTINEL_TOKEN"), "")
        if not token:
            raise ValueError("Missing device token environment variable")
        req = urllib.request.Request(
            url,
            data=json.dumps(packet).encode(),
            method="POST",
            headers={
                "Content-Type": "application/json",
                "Authorization": "Bearer " + token,
                "Idempotency-Key": packet["packet_id"],
            },
        )
        with self.opener.open(req, timeout=10) as response:
            if not 200 <= response.status < 300:
                raise RuntimeError("Upload not accepted")
