#include "barq_protocol.h"

#include <stdio.h>
#include <stdlib.h>
#include <string.h>

namespace barq {

uint8_t crc4(uint16_t data12) {
  uint8_t crc = 0;
  for (int bit = 11; bit >= 0; bit--) {
    const uint8_t top = ((crc >> 3) & 1) ^ ((data12 >> bit) & 1);
    crc = (crc << 1) & 0xF;
    if (top) crc ^= 0x3;
  }
  return crc;
}

uint16_t encodeShot(const Shot &shot) {
  const uint16_t data = static_cast<uint16_t>(
      (shot.unit & 0x7F) << 5 | (shot.weapon & 7) << 2 | (shot.seq & 3));
  return static_cast<uint16_t>(data << 4 | crc4(data));
}

bool decodeShot(uint16_t word, Shot &shot) {
  const uint16_t data = word >> 4;
  if (crc4(data) != (word & 0xF)) return false;
  shot.unit = data >> 5;
  shot.weapon = (data >> 2) & 7;
  shot.seq = data & 3;
  return shot.unit >= 1 && shot.unit <= BARQ_MAX_UNIT &&
         shot.weapon < BARQ_WEAPONS;
}

void shotPulses(uint16_t word, uint16_t (&pulses)[PULSES]) {
  size_t at = 0;
  pulses[at++] = BARQ_IR_HEADER_US;
  for (int bit = BARQ_IR_BITS - 1; bit >= 0; bit--) {
    pulses[at++] = BARQ_IR_GAP_US;
    pulses[at++] = (word >> bit) & 1 ? BARQ_IR_ONE_US : BARQ_IR_ZERO_US;
  }
}

static bool near(uint16_t us, uint16_t wanted) {
  return abs(static_cast<int>(us) - static_cast<int>(wanted)) <=
         BARQ_IR_TOLERANCE_US;
}

bool readPulses(const uint16_t *pulses, size_t count, uint16_t &word) {
  if (count < PULSES || !near(pulses[0], BARQ_IR_HEADER_US)) return false;
  word = 0;
  for (size_t i = 0; i < BARQ_IR_BITS; i++) {
    if (!near(pulses[1 + 2 * i], BARQ_IR_GAP_US)) return false;
    const uint16_t mark = pulses[2 + 2 * i];
    if (near(mark, BARQ_IR_ONE_US)) {
      word = static_cast<uint16_t>(word << 1 | 1);
    } else if (near(mark, BARQ_IR_ZERO_US)) {
      word = static_cast<uint16_t>(word << 1);
    } else {
      return false;
    }
  }
  return true;
}

// CRC-8 (x⁸ + x² + x + 1).
static uint8_t crc8(const uint8_t *bytes, size_t length) {
  uint8_t crc = 0;
  for (size_t i = 0; i < length; i++) {
    crc ^= bytes[i];
    for (int bit = 0; bit < 8; bit++) {
      crc = crc & 0x80 ? static_cast<uint8_t>(crc << 1 ^ 0x07)
                       : static_cast<uint8_t>(crc << 1);
    }
  }
  return crc;
}

void writePacket(const Packet &p, uint8_t (&bytes)[PACKET_BYTES]) {
  bytes[0] = 'B';
  bytes[1] = 'Q';
  bytes[2] = BARQ_LINE_VERSION;
  bytes[3] = static_cast<uint8_t>(p.type);
  bytes[4] = static_cast<uint8_t>(p.kind);
  bytes[5] = p.unit;
  bytes[6] = p.count;
  bytes[7] = p.a;
  bytes[8] = p.b;
  bytes[9] = p.c;
  bytes[10] = p.d;
  bytes[11] = crc8(bytes, PACKET_BYTES - 1);
}

bool readPacket(const uint8_t *bytes, size_t length, Packet &p) {
  if (length != PACKET_BYTES || bytes[0] != 'B' || bytes[1] != 'Q' ||
      bytes[2] != BARQ_LINE_VERSION ||
      crc8(bytes, PACKET_BYTES - 1) != bytes[PACKET_BYTES - 1] ||
      bytes[4] > static_cast<uint8_t>(Kind::Gateway)) {
    return false;
  }
  p.type = static_cast<Type>(bytes[3]);
  p.kind = static_cast<Kind>(bytes[4]);
  p.unit = bytes[5];
  p.count = bytes[6];
  p.a = bytes[7];
  p.b = bytes[8];
  p.c = bytes[9];
  p.d = bytes[10];
  return true;
}

static uint8_t sumOf(const char *body, size_t length) {
  uint8_t sum = 0;
  for (size_t i = 0; i < length; i++) sum ^= static_cast<uint8_t>(body[i]);
  return sum;
}

// Puts `$` before and `*HH` after a body already written at line + 1.
static void finish(char (&line)[LINE_BYTES]) {
  line[0] = '$';
  const size_t length = strlen(line + 1);
  snprintf(line + 1 + length, LINE_BYTES - 1 - length, "*%02X",
           sumOf(line + 1, length));
}

void gatewayLine(char (&line)[LINE_BYTES]) {
  snprintf(line + 1, LINE_BYTES - 1, "GWY,%d", BARQ_LINE_VERSION);
  finish(line);
}

bool reportLine(const Packet &p, char (&line)[LINE_BYTES]) {
  const char kind = p.kind == Kind::Blaster ? 'B' : 'V';
  switch (p.type) {
    case Type::Hello:
      snprintf(line + 1, LINE_BYTES - 1, "HEL,%c,%u", kind, p.unit);
      break;
    case Type::Beat:
      snprintf(line + 1, LINE_BYTES - 1, "BEA,%c,%u,%u", kind, p.unit, p.a);
      break;
    case Type::Shot:
      snprintf(line + 1, LINE_BYTES - 1, "SHT,%u,%u,%u", p.unit, p.a, p.b);
      break;
    case Type::Hit:
      snprintf(line + 1, LINE_BYTES - 1, "HIT,%u,%u,%u,%u,%u", p.unit, p.a, p.b,
               p.c, p.d);
      break;
    default:
      return false;
  }
  finish(line);
  return true;
}

bool checksumOk(const char *line) {
  const char *star = strchr(line, '*');
  if (line[0] != '$' || !star || strlen(star) < 3) return false;
  char *end = nullptr;
  const char hex[3] = {star[1], star[2], 0};
  const long wanted = strtol(hex, &end, 16);
  return *end == 0 &&
         wanted == sumOf(line + 1, static_cast<size_t>(star - line - 1));
}

bool readOrder(const char *line, Packet &p) {
  if (!checksumOk(line)) return false;
  p = Packet{};
  p.kind = Kind::Gateway;
  unsigned unit = 0, a = 0, b = 0, c = 0;
  char kind = 0;
  if (sscanf(line, "$MAT,%u*", &a) == 1) {
    if (a > 1) return false;
    p.type = Type::Match;
    p.a = static_cast<uint8_t>(a);
    return true;
  }
  if (sscanf(line, "$SET,%u,%u,%u,%u*", &unit, &a, &b, &c) == 4) {
    if (unit < 1 || unit > BARQ_MAX_UNIT || a > 4 || b >= BARQ_WEAPONS ||
        c > 2) {
      return false;
    }
    p.type = Type::Set;
    p.unit = static_cast<uint8_t>(unit);
    p.a = static_cast<uint8_t>(a);
    p.b = static_cast<uint8_t>(b);
    p.c = static_cast<uint8_t>(c);
    return true;
  }
  if (sscanf(line, "$TST,%c,%u*", &kind, &unit) == 2) {
    if ((kind != 'B' && kind != 'V') || unit < 1 || unit > BARQ_MAX_UNIT) {
      return false;
    }
    p.type = Type::Test;
    p.unit = static_cast<uint8_t>(unit);
    // Which of the pair: a = 0 blaster, 1 vest.
    p.a = kind == 'B' ? 0 : 1;
    return true;
  }
  return false;
}

}  // namespace barq
