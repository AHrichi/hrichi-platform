// The vest: four groups of infrared receivers. It reports every hit and
// shows what the app answers; it never decides who is out.
#include <barq_device.h>

using namespace barq;

constexpr uint8_t PIXELS = 8;
// No edge for this long: the shot is over.
constexpr uint16_t SILENCE_US = 3000;
// The same shot on the same group again is an echo off a wall.
constexpr uint32_t ECHO_MS = 200;
// How long a hit turns the lights white. Quick hits join into one long flash,
// because more than three flashes a second can start a seizure (WCAG 2.3.1).
constexpr uint32_t HIT_LIGHT_MS = 350;
static_assert(3 * HIT_LIGHT_MS >= 1000, "Never more than 3 flashes a second");

static Device device;
static Pixels lights;
static Pulse motor;

static bool matchOn = false;
static uint32_t linkAt = 0;
static State state = State::Locked;
static uint8_t team = 0;
static uint32_t hurtUntil = 0;

// One group: several receivers whose outputs share a wire. Each pulls the
// wire low when it sees the carrier, so any of them is enough.
class Group {
 public:
  void begin(int pin) {
    pin_ = pin;
    rmtInit(pin_, RMT_RX_MODE, RMT_MEM_NUM_BLOCKS_1, 1000000);
    rmtSetRxMaxThreshold(pin_, SILENCE_US);
    listen();
  }

  // True when a whole, undamaged shot arrived.
  bool heard(Shot &shot) {
    if (!rmtReceiveCompleted(pin_)) return false;
    uint16_t pulses[2 * MOST];
    size_t count = 0;
    const size_t got = min(symbols_, static_cast<size_t>(MOST));
    for (size_t i = 0; i < got; i++) {
      // The receiver's output is low while it sees light.
      if (i == 0 && data_[0].level0 != 0) break;
      if (data_[i].duration0 == 0) break;
      pulses[count++] = data_[i].duration0;
      if (data_[i].duration1 == 0) break;
      pulses[count++] = data_[i].duration1;
    }
    listen();
    uint16_t word = 0;
    if (!readPulses(pulses, count, word) || !decodeShot(word, shot)) {
      return false;
    }
    const uint32_t now = millis();
    if (word == lastWord_ && now - lastAt_ < ECHO_MS) return false;
    lastWord_ = word;
    lastAt_ = now;
    return true;
  }

 private:
  static constexpr size_t MOST = 40;
  void listen() {
    symbols_ = MOST;
    rmtReadAsync(pin_, data_, &symbols_);
  }
  int pin_ = -1;
  rmt_data_t data_[MOST] = {};
  size_t symbols_ = 0;
  uint16_t lastWord_ = 0;
  uint32_t lastAt_ = 0;
};
// Head, front, back, shoulder: the app's order.
static Group groups[4];

static void obey(const Packet &p) {
  if (p.kind != Kind::Gateway) return;
  if (p.type == Type::Match) {
    matchOn = p.a == 1;
    linkAt = millis();
  } else if (p.type == Type::Set && p.unit == device.unit()) {
    const State next = static_cast<State>(p.c);
    if (next != state && next == State::Out) {
      tone(BARQ_VEST_BUZZER, 300, 600);
      motor.start(600);
    } else if (next != state && next == State::Ready) {
      tone(BARQ_VEST_BUZZER, 1200, 150);
    }
    state = next;
    team = min<uint8_t>(p.a, 4);
  } else if (p.type == Type::Test && p.a == 1 && p.unit == device.unit()) {
    hurtUntil = millis() + 600;
    tone(BARQ_VEST_BUZZER, 900, 300);
    motor.start(300);
  }
}

static void showState(bool linked) {
  const uint32_t now = millis();
  if (static_cast<int32_t>(hurtUntil - now) > 0) {
    lights.show({120, 120, 120});
  } else if (device.unit() == 0) {
    lights.show({30, 30, 30});
  } else if (!linked) {
    lights.show(now % 1000 < 100 ? Color{60, 30, 0} : Color{0, 0, 0});
  } else if (!matchOn || state == State::Locked) {
    lights.show(dim(TEAM_COLORS[team], 8));
  } else if (state == State::Out) {
    lights.show(now % 500 < 250 ? Color{60, 0, 0} : Color{0, 0, 0});
  } else {
    lights.show(dim(TEAM_COLORS[team], 35));
  }
}

void setup() {
  device.begin(Kind::Vest);
  lights.begin(BARQ_VEST_PIXELS, PIXELS);
  motor.begin(BARQ_VEST_MOTOR);
  groups[0].begin(BARQ_VEST_RECEIVER_HEAD);
  groups[1].begin(BARQ_VEST_RECEIVER_FRONT);
  groups[2].begin(BARQ_VEST_RECEIVER_BACK);
  groups[3].begin(BARQ_VEST_RECEIVER_SHOULDER);
}

void loop() {
  Packet packet{};
  while (device.receive(packet)) obey(packet);
  device.console();
  device.beat(BARQ_VEST_BATTERY_SENSE);
  motor.loop();

  for (uint8_t zone = 0; zone < 4; zone++) {
    Shot shot{};
    if (!groups[zone].heard(shot)) continue;
    // Its own blaster, seen in a mirror or off a wall.
    if (device.unit() == 0 || shot.unit == device.unit()) continue;
    device.send({Type::Hit, Kind::Vest, device.unit(), 0, shot.unit,
                 shot.weapon, zone, shot.seq},
                3);
    // Felt at once; whether it counts is the app's answer.
    if (state == State::Ready) {
      hurtUntil = millis() + HIT_LIGHT_MS;
      motor.start(80);
    }
  }
  const bool linked = linkAt != 0 && millis() - linkAt < LINK_LOST_MS;
  showState(linked);
  delay(1);
}
