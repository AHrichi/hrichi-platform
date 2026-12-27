// The gateway: a bare board on the counter's computer. Radio packets become
// lines of text for the app, and the app's lines become radio packets.
#include <barq_device.h>

using namespace barq;

// Without a word from the app for this long, the match stops everywhere: a
// closed laptop must not leave blasters firing.
constexpr uint32_t APP_LOST_MS = 5000;
// A lost order heals by itself: the last one for each unit goes round again.
constexpr uint32_t AGAIN_MS = 50;

static Device device;
static bool matchOn = false;
static uint32_t appAt = 0;
static uint32_t beatAt = 0;
static uint32_t againAt = 0;
static uint8_t againUnit = 0;
static Packet orders[BARQ_MAX_UNIT + 1];
static bool known[BARQ_MAX_UNIT + 1];

static char line[LINE_BYTES];
static size_t lineLength = 0;

static void sendMatch(uint8_t times) {
  device.send({Type::Match, Kind::Gateway, 0, 0,
               static_cast<uint8_t>(matchOn ? 1 : 0), 0, 0, 0},
              times);
}

static void order(const char *text) {
  Packet p{};
  if (!readOrder(text, p)) return;
  appAt = millis();
  if (p.type == Type::Match) {
    // The app repeats this every second or two, to say it is there.
    const bool changed = matchOn != (p.a == 1);
    matchOn = p.a == 1;
    if (changed) sendMatch(3);
    return;
  }
  if (p.type == Type::Set) {
    orders[p.unit] = p;
    known[p.unit] = true;
  }
  device.send(p, 3);
}

static void readApp() {
  while (Serial.available() > 0) {
    const char c = static_cast<char>(Serial.read());
    if (c == '\n' || c == '\r') {
      line[lineLength] = 0;
      if (lineLength > 0) order(line);
      lineLength = 0;
    } else if (lineLength < LINE_BYTES - 1) {
      line[lineLength++] = c;
    } else {
      lineLength = 0;  // Too long to be ours.
    }
  }
}

void setup() { device.begin(Kind::Gateway); }

void loop() {
  readApp();
  char text[LINE_BYTES];
  Packet packet{};
  while (device.receive(packet)) {
    if (packet.kind != Kind::Gateway && reportLine(packet, text)) {
      Serial.println(text);
    }
  }
  const uint32_t now = millis();
  if (matchOn && now - appAt > APP_LOST_MS) {
    matchOn = false;
    sendMatch(3);
  }
  if (now - beatAt >= 1000) {
    beatAt = now;
    sendMatch(1);
    gatewayLine(text);
    Serial.println(text);
  }
  if (now - againAt >= AGAIN_MS) {
    againAt = now;
    for (uint8_t i = 0; i < BARQ_MAX_UNIT; i++) {
      againUnit = againUnit % BARQ_MAX_UNIT + 1;
      if (known[againUnit]) {
        device.send(orders[againUnit]);
        break;
      }
    }
  }
  delay(1);
}
