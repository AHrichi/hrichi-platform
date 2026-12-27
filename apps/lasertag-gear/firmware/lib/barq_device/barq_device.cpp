#include "barq_device.h"

#include <Preferences.h>
#include <WiFi.h>
#include <esp_now.h>
#include <freertos/FreeRTOS.h>
#include <freertos/queue.h>

namespace barq {

const Color TEAM_COLORS[5] = {
    {255, 190, 0}, {255, 0, 0}, {0, 40, 255}, {0, 200, 255}, {60, 255, 0}};

static const uint8_t EVERYONE[ESP_NOW_ETH_ALEN] = {0xFF, 0xFF, 0xFF,
                                                   0xFF, 0xFF, 0xFF};
static QueueHandle_t arrived = nullptr;

// Runs in the radio's own task: only hands the packet over.
static void onReceive(const esp_now_recv_info_t *, const uint8_t *data,
                      int length) {
  Packet packet{};
  if (length > 0 && readPacket(data, static_cast<size_t>(length), packet)) {
    xQueueSend(arrived, &packet, 0);
  }
}

static void stop(const char *why) {
  // Nothing works without the radio: say so, then try again from the start.
  Serial.println(why);
  delay(3000);
  ESP.restart();
}

void Device::begin(Kind kind) {
  kind_ = kind;
  Serial.begin(SERIAL_BAUD);
  if (kind_ != Kind::Gateway) {
    Preferences store;
    store.begin("barq", true);
    unit_ = store.getUChar("unit", 0);
    store.end();
    Serial.println();
    if (unit_ == 0) {
      Serial.println("This board has no number yet. Type: unit 7");
    } else {
      Serial.printf("BARQ unit %u\n", unit_);
    }
  }
  for (auto &kindRow : seen_) {
    for (auto &last : kindRow) last = -1;
  }
  // A restarted board must not repeat the counts it used before.
  count_ = static_cast<uint8_t>(esp_random());

  arrived = xQueueCreate(64, sizeof(Packet));
  WiFi.mode(WIFI_STA);
  WiFi.setChannel(RADIO_CHANNEL);
  while (!WiFi.STA.started()) delay(10);
  // Asleep, the radio would miss broadcasts.
  WiFi.setSleep(false);
  if (!arrived || esp_now_init() != ESP_OK) stop("The radio didn't start");
  esp_now_register_recv_cb(onReceive);
  esp_now_peer_info_t peer = {};
  memcpy(peer.peer_addr, EVERYONE, sizeof EVERYONE);
  peer.channel = RADIO_CHANNEL;
  peer.ifidx = WIFI_IF_STA;
  peer.encrypt = false;
  if (esp_now_add_peer(&peer) != ESP_OK) stop("The radio has no peer");
  if (kind_ != Kind::Gateway && unit_ != 0) {
    send({Type::Hello, kind_, unit_, 0, 0, 0, 0, 0}, 3);
  }
}

void Device::console() {
  while (Serial.available() > 0) {
    const char c = static_cast<char>(Serial.read());
    if (c != '\n' && c != '\r') {
      if (typedLength_ < sizeof typed_ - 1) typed_[typedLength_++] = c;
      continue;
    }
    typed_[typedLength_] = 0;
    typedLength_ = 0;
    unsigned number = 0;
    if (sscanf(typed_, "unit %u", &number) != 1) continue;
    if (number < 1 || number > BARQ_MAX_UNIT) {
      Serial.printf("A number from 1 to %d\n", BARQ_MAX_UNIT);
      continue;
    }
    Preferences store;
    store.begin("barq", false);
    store.putUChar("unit", static_cast<uint8_t>(number));
    store.end();
    Serial.printf("This board is now unit %u\n", number);
    delay(100);
    ESP.restart();
  }
}

bool Device::receive(Packet &packet) {
  while (xQueueReceive(arrived, &packet, 0) == pdTRUE) {
    const uint8_t unit = packet.unit <= BARQ_MAX_UNIT ? packet.unit : 0;
    int16_t &last = seen_[static_cast<uint8_t>(packet.kind)][unit];
    if (last == packet.count) continue;
    last = packet.count;
    return true;
  }
  return false;
}

void Device::send(Packet packet, uint8_t times) {
  packet.kind = kind_;
  packet.count = ++count_;
  uint8_t bytes[PACKET_BYTES];
  writePacket(packet, bytes);
  for (uint8_t i = 0; i < times; i++) {
    esp_now_send(EVERYONE, bytes, sizeof bytes);
    // A short wait of its own length, so two boards don't collide twice.
    if (i + 1 < times) delayMicroseconds(500 + esp_random() % 1500);
  }
}

void Device::beat(int batteryPin) {
  if (unit_ == 0 || millis() - lastBeat_ < BEAT_MS) return;
  lastBeat_ = millis();
  // Two equal resistors halve the cell's voltage for the pin.
  const uint32_t cell = analogReadMilliVolts(batteryPin) * 2;
  const long percent = map(constrain(cell, 3300UL, 4150UL), 3300, 4150, 0, 100);
  send({Type::Beat, kind_, unit_, 0, static_cast<uint8_t>(percent), 0, 0, 0});
}

void Pixels::begin(int pin, uint8_t count) {
  pin_ = pin;
  count_ = min(count, MOST);
  // 10 MHz: a tick is 0.1 microseconds.
  rmtInit(pin_, RMT_TX_MODE, RMT_MEM_NUM_BLOCKS_1, 10000000);
  show({0, 0, 0});
}

void Pixels::show(Color color) {
  // WS2812B wants green first, the highest bit first.
  const uint32_t grb = static_cast<uint32_t>(color.g) << 16 |
                       static_cast<uint32_t>(color.r) << 8 | color.b;
  if (grb == shown_) return;
  shown_ = grb;
  size_t at = 0;
  for (uint8_t pixel = 0; pixel < count_; pixel++) {
    for (int bit = 23; bit >= 0; bit--) {
      const bool one = (grb >> bit) & 1;
      data_[at].level0 = 1;
      data_[at].duration0 = one ? 8 : 4;
      data_[at].level1 = 0;
      data_[at].duration1 = one ? 4 : 8;
      at++;
    }
  }
  rmtWrite(pin_, data_, at, 10);
}

void Pulse::begin(int pin) {
  pin_ = pin;
  pinMode(pin_, OUTPUT);
  digitalWrite(pin_, LOW);
}

void Pulse::start(uint32_t ms) {
  digitalWrite(pin_, HIGH);
  until_ = millis() + ms;
}

void Pulse::loop() {
  if (until_ != 0 && static_cast<int32_t>(millis() - until_) >= 0) {
    digitalWrite(pin_, LOW);
    until_ = 0;
  }
}

Color dim(Color color, uint8_t percent) {
  return {static_cast<uint8_t>(color.r * percent / 100),
          static_cast<uint8_t>(color.g * percent / 100),
          static_cast<uint8_t>(color.b * percent / 100)};
}

}  // namespace barq
