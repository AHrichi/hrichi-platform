// What every BARQ board does: keep its number, talk on the radio, light its
// pixels, and answer the serial monitor.
#pragma once
#include <Arduino.h>
#include <barq_protocol.h>

namespace barq {

// All the gear shares one channel; change it here if the venue's own Wi-Fi
// is on the same one.
constexpr uint8_t RADIO_CHANNEL = 1;
constexpr uint32_t SERIAL_BAUD = 460800;
// The gateway speaks every second: this long without it and the gear stops.
constexpr uint32_t LINK_LOST_MS = 3500;
constexpr uint32_t BEAT_MS = 2000;

struct Color {
  uint8_t r, g, b;
};
// Solo, red, blue, human, infected: the app's order.
extern const Color TEAM_COLORS[5];

class Device {
 public:
  // Serial, the number kept in flash, then the radio.
  void begin(Kind kind);
  // Reads the serial monitor (`unit 7`). Not for the gateway: its serial
  // line belongs to the app.
  void console();
  uint8_t unit() const { return unit_; }
  // The next packet nobody has seen yet.
  bool receive(Packet &packet);
  // Broadcasts are not confirmed, so what matters goes out several times
  // with the same count, and the other side keeps the first.
  void send(Packet packet, uint8_t times = 1);
  // Says it is alive, with its battery, every two seconds.
  void beat(int batteryPin);

 private:
  Kind kind_ = Kind::Gateway;
  uint8_t unit_ = 0;
  uint8_t count_ = 0;
  uint32_t lastBeat_ = 0;
  char typed_[24] = {0};
  uint8_t typedLength_ = 0;
  int16_t seen_[3][BARQ_MAX_UNIT + 1];
};

// A strip of WS2812B lights.
class Pixels {
 public:
  void begin(int pin, uint8_t count);
  // Every light the same colour; sent only when it changed.
  void show(Color color);

 private:
  static constexpr uint8_t MOST = 16;
  int pin_ = -1;
  uint8_t count_ = 0;
  uint32_t shown_ = 0xFFFFFFFF;
  rmt_data_t data_[MOST * 24];
};

// A motor or a light that switches itself off.
class Pulse {
 public:
  void begin(int pin);
  void start(uint32_t ms);
  void loop();

 private:
  int pin_ = -1;
  uint32_t until_ = 0;
};

Color dim(Color color, uint8_t percent);

}  // namespace barq
