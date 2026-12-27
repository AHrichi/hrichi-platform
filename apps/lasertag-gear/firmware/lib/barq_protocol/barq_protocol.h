// The shot in infrared, the packets on the radio and the lines over USB.
// Plain C++ with no Arduino in it, so `pio test -e native` runs it anywhere.
#pragma once
#include <barq_shared.h>
#include <stddef.h>
#include <stdint.h>

namespace barq {

// ---- The shot: unit (7 bits), weapon (3), shot number (2), check (4) ----

struct Shot {
  uint8_t unit;
  uint8_t weapon;
  uint8_t seq;
};

uint8_t crc4(uint16_t data12);
uint16_t encodeShot(const Shot &shot);
bool decodeShot(uint16_t word, Shot &shot);

// Light on, light off, light on… in microseconds.
constexpr size_t PULSES = 2 * BARQ_IR_BITS + 1;
void shotPulses(uint16_t word, uint16_t (&pulses)[PULSES]);
bool readPulses(const uint16_t *pulses, size_t count, uint16_t &word);

// ---- The radio: ESP-NOW broadcasts, eleven bytes and a check ----

enum class Kind : uint8_t { Blaster = 0, Vest = 1, Gateway = 2 };
enum class State : uint8_t { Ready = 0, Out = 1, Locked = 2 };
enum class Type : uint8_t {
  Hello = 1,   // unit
  Beat = 2,    // unit, a = battery %
  Shot = 3,    // unit = blaster, a = weapon, b = shot number
  Hit = 4,     // unit = vest, a = shooter, b = weapon, c = zone, d = shot number
  Match = 16,  // a = 1 while a match runs; also the gateway's heartbeat
  Set = 17,    // unit, a = team, b = weapon, c = state
  Test = 18,   // unit, kind: light, sound and buzz once
};

struct Packet {
  Type type;
  Kind kind;
  uint8_t unit;
  // One more each packet, per sender: a packet sent twice is one packet.
  uint8_t count;
  uint8_t a, b, c, d;
};
constexpr size_t PACKET_BYTES = 12;
void writePacket(const Packet &packet, uint8_t (&bytes)[PACKET_BYTES]);
bool readPacket(const uint8_t *bytes, size_t length, Packet &packet);

// ---- The lines over USB: `$TYPE,field,field*HH` ----

constexpr size_t LINE_BYTES = 64;
// Writes the line for a report the gateway passes on. False: nothing to say.
bool reportLine(const Packet &packet, char (&line)[LINE_BYTES]);
void gatewayLine(char (&line)[LINE_BYTES]);
// Reads an order from the app into a packet for the radio.
bool readOrder(const char *line, Packet &packet);
bool checksumOk(const char *line);

}  // namespace barq
