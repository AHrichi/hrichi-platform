// What the app and the firmware must agree on: the infrared code, the pins
// and a few worked examples. The TypeScript side is in ../src/lib/gear; its
// tests read this file, and the firmware's tests run the same examples.
#pragma once
#include <stdint.h>

#define BARQ_LINE_VERSION 1
#define BARQ_MAX_UNIT 99

// Infrared, in microseconds (TSOP48xx data sheet, Vishay 82459).
#define BARQ_IR_CARRIER_HZ 38000
#define BARQ_IR_HEADER_US 1800
#define BARQ_IR_ZERO_US 600
#define BARQ_IR_ONE_US 1200
#define BARQ_IR_GAP_US 600
#define BARQ_IR_BITS 16
#define BARQ_IR_TOLERANCE_US 250

// Blaster pins.
#define BARQ_BLASTER_IR_LED 4
#define BARQ_BLASTER_TRIGGER 5
#define BARQ_BLASTER_RELOAD 6
#define BARQ_BLASTER_BUZZER 7
#define BARQ_BLASTER_MOTOR 15
#define BARQ_BLASTER_PIXELS 16
#define BARQ_BLASTER_BATTERY_SENSE 1

// Vest pins.
#define BARQ_VEST_RECEIVER_HEAD 4
#define BARQ_VEST_RECEIVER_FRONT 5
#define BARQ_VEST_RECEIVER_BACK 6
#define BARQ_VEST_RECEIVER_SHOULDER 17
#define BARQ_VEST_BUZZER 7
#define BARQ_VEST_MOTOR 15
#define BARQ_VEST_PIXELS 16
#define BARQ_VEST_BATTERY_SENSE 1

// Weapon numbers: 0 rifle, 1 pistol, 2 smg, 3 shotgun, 4 sniper, 5 claw.
#define BARQ_WEAPONS 6
// Magazine, milliseconds between shots, milliseconds to reload.
#define BARQ_WEAPON_TABLE \
  { {20, 200, 2200}, {12, 333, 1500}, {30, 100, 2000}, \
    {6, 1000, 2500}, {5, 1500, 3000}, {255, 1000, 0} }

struct BarqShotExample {
  uint8_t unit;
  uint8_t weapon;
  uint8_t seq;
  uint16_t word;
};
struct BarqLineExample {
  const char *line;
};

// clang-format off
static const BarqShotExample BARQ_SHOT_EXAMPLES[] = {
  {1, 0, 0, 0x020A},
  {7, 2, 2, 0x0EAE},
  {42, 3, 1, 0x54D5},
  {99, 5, 3, 0xC779},
};
static const BarqLineExample BARQ_REPORT_EXAMPLES[] = {
  {"$GWY,1*54"},
  {"$HEL,V,7*20"},
  {"$BEA,B,12,88*2B"},
  {"$SHT,7,4,3*53"},
  {"$HIT,99,1,5,3,0*7E"},
};
static const BarqLineExample BARQ_ORDER_EXAMPLES[] = {
  {"$MAT,1*45"},
  {"$SET,7,4,5,1*45"},
  {"$TST,V,7*32"},
};
// clang-format on
