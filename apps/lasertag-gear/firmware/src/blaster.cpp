// The blaster: a trigger, a reload button and one infrared LED. It fires
// only while the app runs a match and says this player is in the game.
#include <barq_device.h>

using namespace barq;

struct Weapon {
  uint16_t magazine;
  uint16_t shotMs;
  uint16_t reloadMs;
};
static const Weapon WEAPONS[BARQ_WEAPONS] = BARQ_WEAPON_TABLE;

// How strong the light is, by weapon: the part of each carrier cycle the LED
// is on. A first guess from the ranges in the app; the range test sets it.
static const float DUTY[BARQ_WEAPONS] = {0.10f,  0.025f, 0.036f,
                                         0.010f, 0.33f,  0.002f};
constexpr uint32_t DEBOUNCE_MS = 15;

static Device device;
static Pixels light;
static Pulse motor;

static bool matchOn = false;
static uint32_t linkAt = 0;
static State state = State::Locked;
static uint8_t team = 0;
static uint8_t weapon = 0;
static uint16_t ammo = 0;
static uint8_t shotNumber = 0;
static uint32_t nextShotAt = 0;
static uint32_t reloadedAt = 0;

class Button {
 public:
  void begin(int pin) {
    pin_ = pin;
    pinMode(pin, INPUT_PULLUP);
  }
  bool down() {
    const bool now = digitalRead(pin_) == LOW;
    if (now != raw_) {
      raw_ = now;
      changedAt_ = millis();
    } else if (now != down_ && millis() - changedAt_ >= DEBOUNCE_MS) {
      down_ = now;
    }
    return down_;
  }

 private:
  int pin_ = -1;
  bool raw_ = false;
  bool down_ = false;
  uint32_t changedAt_ = 0;
};
static Button trigger;
static Button reload;

static void useWeapon(uint8_t id) {
  weapon = id;
  ammo = WEAPONS[id].magazine;
  reloadedAt = 0;
  // The library passes this flag on as "active low", whatever its comment
  // says: false flashes the carrier while the light should be on.
  rmtSetCarrier(BARQ_BLASTER_IR_LED, true, false, BARQ_IR_CARRIER_HZ, DUTY[id]);
}

static void flash() {
  shotNumber = (shotNumber + 1) & 3;
  uint16_t pulses[PULSES];
  shotPulses(encodeShot({device.unit(), weapon, shotNumber}), pulses);
  // Kept after this returns: the hardware sends it in the background.
  static rmt_data_t symbols[(PULSES + 1) / 2];
  for (size_t i = 0; i < RMT_SYMBOLS_OF(symbols); i++) {
    symbols[i].level0 = 1;
    symbols[i].duration0 = pulses[2 * i];
    symbols[i].level1 = 0;
    // After the last pulse: a gap, then silence.
    symbols[i].duration1 =
        2 * i + 1 < PULSES ? pulses[2 * i + 1] : BARQ_IR_GAP_US;
  }
  rmtWriteAsync(BARQ_BLASTER_IR_LED, symbols, RMT_SYMBOLS_OF(symbols));
}

static void fire() {
  flash();
  ammo--;
  nextShotAt = millis() + WEAPONS[weapon].shotMs;
  tone(BARQ_BLASTER_BUZZER, 1400, 40);
  motor.start(35);
  device.send({Type::Shot, Kind::Blaster, device.unit(), 0, weapon, shotNumber,
               0, 0},
              2);
}

static void obey(const Packet &p) {
  if (p.kind != Kind::Gateway) return;
  if (p.type == Type::Match) {
    matchOn = p.a == 1;
    linkAt = millis();
  } else if (p.type == Type::Set && p.unit == device.unit()) {
    const bool back = state != State::Ready &&
                      static_cast<State>(p.c) == State::Ready;
    state = static_cast<State>(p.c);
    team = min<uint8_t>(p.a, 4);
    if (p.b < BARQ_WEAPONS && (p.b != weapon || back)) useWeapon(p.b);
  } else if (p.type == Type::Test && p.a == 0 && p.unit == device.unit()) {
    flash();
    tone(BARQ_BLASTER_BUZZER, 900, 200);
    motor.start(200);
  }
}

static void showState(bool linked) {
  const uint32_t now = millis();
  if (device.unit() == 0) {
    light.show({40, 40, 40});  // White: give this board a number.
  } else if (!linked) {
    light.show(now % 1000 < 100 ? Color{60, 30, 0} : Color{0, 0, 0});
  } else if (!matchOn || state == State::Locked) {
    light.show(dim(TEAM_COLORS[team], 8));
  } else if (state == State::Out) {
    light.show(now % 500 < 250 ? Color{60, 0, 0} : Color{0, 0, 0});
  } else if (ammo == 0 || reloadedAt != 0) {
    light.show(now % 300 < 150 ? Color{60, 60, 60} : Color{0, 0, 0});
  } else {
    light.show(dim(TEAM_COLORS[team], 40));
  }
}

void setup() {
  // The LED first, and dark: it must never stay on by accident.
  pinMode(BARQ_BLASTER_IR_LED, OUTPUT);
  digitalWrite(BARQ_BLASTER_IR_LED, LOW);
  device.begin(Kind::Blaster);
  rmtInit(BARQ_BLASTER_IR_LED, RMT_TX_MODE, RMT_MEM_NUM_BLOCKS_1, 1000000);
  light.begin(BARQ_BLASTER_PIXELS, 1);
  motor.begin(BARQ_BLASTER_MOTOR);
  trigger.begin(BARQ_BLASTER_TRIGGER);
  reload.begin(BARQ_BLASTER_RELOAD);
  useWeapon(0);
}

void loop() {
  Packet packet{};
  while (device.receive(packet)) obey(packet);
  device.console();
  device.beat(BARQ_BLASTER_BATTERY_SENSE);
  motor.loop();

  const uint32_t now = millis();
  const bool linked = linkAt != 0 && now - linkAt < LINK_LOST_MS;
  const bool pulled = trigger.down();
  if (reload.down() && reloadedAt == 0 && ammo < WEAPONS[weapon].magazine) {
    reloadedAt = now + WEAPONS[weapon].reloadMs;
    tone(BARQ_BLASTER_BUZZER, 600, 80);
  }
  if (reloadedAt != 0 && static_cast<int32_t>(now - reloadedAt) >= 0) {
    reloadedAt = 0;
    ammo = WEAPONS[weapon].magazine;
    tone(BARQ_BLASTER_BUZZER, 1000, 80);
  }
  if (pulled && linked && matchOn && state == State::Ready && ammo > 0 &&
      reloadedAt == 0 && device.unit() != 0 &&
      static_cast<int32_t>(now - nextShotAt) >= 0) {
    fire();
  }
  showState(linked);
  delay(1);
}
