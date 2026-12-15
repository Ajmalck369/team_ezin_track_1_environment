"""Physical IO only. Never generates substitute data."""

import math
from pathlib import Path


def parse_temperature(text):
    lines = text.splitlines()
    if len(lines) < 2 or not lines[0].strip().endswith("YES"):
        raise ValueError("DS18B20 CRC failed")
    value = float(lines[1].split("t=")[1]) / 1000
    if not -55 <= value <= 125:
        raise ValueError("Temperature outside device range")
    return value


def calibrate(voltage, points):
    if len(points) < 2:
        raise ValueError("At least two measured calibration points required")
    pairs = sorted((float(p[0]), float(p[1])) for p in points)
    if len(set(x for x, y in pairs)) != len(pairs):
        raise ValueError("Duplicate calibration voltages")
    if not pairs[0][0] <= voltage <= pairs[-1][0]:
        raise ValueError("Voltage outside calibrated range")
    for (x0, y0), (x1, y1) in zip(pairs, pairs[1:]):
        if x0 <= voltage <= x1:
            return y0 + (voltage - x0) * (y1 - y0) / (x1 - x0)
    raise ValueError("Invalid calibration")


class Readers:
    def __init__(self):
        self.adcs = {}
        self.modbus = {}
        self.i2c = None
        self.bmes = {}

    def read(self, c):
        kind = c["driver"]
        raw = None
        if kind == "ds18b20":
            device = c.get("device_id", "")
            if not device.startswith("28-") or "/" in device:
                raise ValueError("Set the exact DS18B20 device_id")
            value = parse_temperature(
                (Path("/sys/bus/w1/devices") / device / "w1_slave").read_text()
            )
        elif kind == "ads1115":
            from adafruit_ads1x15 import ADS1115, AnalogIn
            import board

            if self.i2c is None:
                self.i2c = board.I2C()
            address = int(c.get("address", 72))
            channel = int(c["channel"])
            if channel not in range(4):
                raise ValueError("ADC channel must be 0..3")
            if address not in self.adcs:
                self.adcs[address] = ADS1115(self.i2c, address=address)
            raw = float(AnalogIn(self.adcs[address], channel).voltage)
            if raw < 0 or raw > float(c.get("max_input_v", 3.3)):
                raise ValueError("ADC input outside configured safe range")
            value = calibrate(raw, c.get("calibration", []))
        elif kind == "bme280":
            import board
            from adafruit_bme280 import basic

            if self.i2c is None:
                self.i2c = board.I2C()
            address = int(c.get("address", 118))
            if address not in self.bmes:
                self.bmes[address] = basic.Adafruit_BME280_I2C(
                    self.i2c, address=address
                )
            field = c["field"]
            if field not in ("temperature", "relative_humidity", "pressure"):
                raise ValueError("Invalid BME280 field")
            value = float(getattr(self.bmes[address], field))
        elif kind == "modbus":
            import minimalmodbus

            key = (c["port"], int(c["slave"]))
            if key not in self.modbus:
                self.modbus[key] = minimalmodbus.Instrument(
                    *key, close_port_after_each_call=True
                )
            inst = self.modbus[key]
            inst.serial.baudrate = int(c["baudrate"])
            inst.serial.timeout = 1
            inst.serial.parity = c.get("parity", "N")
            inst.serial.stopbits = int(c.get("stopbits", 1))
            inst.serial.bytesize = 8
            if c.get("register") is None:
                raise ValueError("Set manufacturer Modbus register address")
            value = inst.read_register(
                int(c["register"]),
                int(c.get("decimals", 0)),
                int(c.get("functioncode", 3)),
                bool(c.get("signed", False)),
            )
            value = value * float(c.get("scale", 1)) + float(c.get("offset", 0))
        else:
            raise ValueError("Unknown physical driver")
        if not math.isfinite(value):
            raise ValueError("Non-finite reading")
        return value, raw

    def sample(self, configs):
        readings = {}
        for c in configs:
            r = {
                "label": c["label"],
                "unit": c["unit"],
                "value": None,
                "status": "disabled",
                "source": c["driver"],
            }
            if c.get("enabled"):
                try:
                    r["value"], r["raw_voltage"] = self.read(c)
                    r["status"] = "measured"
                except Exception as e:
                    r["status"] = "sensor error"
                    r["error"] = str(e)[:180]
            readings[c["id"]] = r
        return readings
