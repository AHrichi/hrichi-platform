// The same worked examples the app's tests use (barq_shared.h).
#include <barq_protocol.h>
#include <string.h>
#include <unity.h>

using namespace barq;

void setUp() {}
void tearDown() {}

static void shots_match_the_app() {
  for (const auto &example : BARQ_SHOT_EXAMPLES) {
    const Shot shot{example.unit, example.weapon, example.seq};
    TEST_ASSERT_EQUAL_HEX16(example.word, encodeShot(shot));
  }
}

static void every_shot_comes_back() {
  for (uint8_t unit = 1; unit <= BARQ_MAX_UNIT; unit++) {
    for (uint8_t weapon = 0; weapon < BARQ_WEAPONS; weapon++) {
      for (uint8_t seq = 0; seq < 4; seq++) {
        uint16_t pulses[PULSES];
        shotPulses(encodeShot({unit, weapon, seq}), pulses);
        uint16_t word = 0;
        Shot back{};
        TEST_ASSERT_TRUE(readPulses(pulses, PULSES, word));
        TEST_ASSERT_TRUE(decodeShot(word, back));
        TEST_ASSERT_EQUAL_UINT8(unit, back.unit);
        TEST_ASSERT_EQUAL_UINT8(weapon, back.weapon);
        TEST_ASSERT_EQUAL_UINT8(seq, back.seq);
      }
    }
  }
}

static void damaged_shots_are_refused() {
  const uint16_t word = encodeShot({7, 2, 2});
  Shot shot{};
  for (int bit = 0; bit < 16; bit++) {
    TEST_ASSERT_FALSE(decodeShot(word ^ (1 << bit), shot));
  }
  uint16_t pulses[PULSES];
  shotPulses(word, pulses);
  uint16_t back = 0;
  TEST_ASSERT_FALSE(readPulses(pulses, PULSES - 1, back));
  pulses[4] = 5000;
  TEST_ASSERT_FALSE(readPulses(pulses, PULSES, back));
}

static void packets_come_back_or_are_refused() {
  const Packet sent{Type::Hit, Kind::Vest, 7, 200, 3, 1, 2, 1};
  uint8_t bytes[PACKET_BYTES];
  writePacket(sent, bytes);
  Packet got{};
  TEST_ASSERT_TRUE(readPacket(bytes, sizeof bytes, got));
  TEST_ASSERT_EQUAL_UINT8(7, got.unit);
  TEST_ASSERT_EQUAL_UINT8(200, got.count);
  TEST_ASSERT_EQUAL_UINT8(3, got.a);
  TEST_ASSERT_EQUAL_UINT8(1, got.d);
  TEST_ASSERT_FALSE(readPacket(bytes, sizeof bytes - 1, got));
  bytes[5] ^= 1;
  TEST_ASSERT_FALSE(readPacket(bytes, sizeof bytes, got));
}

static void reports_match_the_app() {
  char line[LINE_BYTES];
  gatewayLine(line);
  TEST_ASSERT_EQUAL_STRING(BARQ_REPORT_EXAMPLES[0].line, line);
  const Packet packets[] = {
      {Type::Hello, Kind::Vest, 7, 0, 0, 0, 0, 0},
      {Type::Beat, Kind::Blaster, 12, 0, 88, 0, 0, 0},
      {Type::Shot, Kind::Blaster, 7, 0, 4, 3, 0, 0},
      {Type::Hit, Kind::Vest, 99, 0, 1, 5, 3, 0},
  };
  for (size_t i = 0; i < 4; i++) {
    TEST_ASSERT_TRUE(reportLine(packets[i], line));
    TEST_ASSERT_EQUAL_STRING(BARQ_REPORT_EXAMPLES[i + 1].line, line);
  }
}

static void orders_match_the_app() {
  Packet p{};
  TEST_ASSERT_TRUE(readOrder(BARQ_ORDER_EXAMPLES[0].line, p));
  TEST_ASSERT_TRUE(p.type == Type::Match);
  TEST_ASSERT_EQUAL_UINT8(1, p.a);
  TEST_ASSERT_TRUE(readOrder(BARQ_ORDER_EXAMPLES[1].line, p));
  TEST_ASSERT_TRUE(p.type == Type::Set);
  TEST_ASSERT_EQUAL_UINT8(7, p.unit);
  TEST_ASSERT_EQUAL_UINT8(4, p.a);
  TEST_ASSERT_EQUAL_UINT8(5, p.b);
  TEST_ASSERT_EQUAL_UINT8(1, p.c);
  TEST_ASSERT_TRUE(readOrder(BARQ_ORDER_EXAMPLES[2].line, p));
  TEST_ASSERT_TRUE(p.type == Type::Test);
  TEST_ASSERT_EQUAL_UINT8(1, p.a);
}

static void bad_orders_are_refused() {
  Packet p{};
  TEST_ASSERT_FALSE(readOrder("", p));
  TEST_ASSERT_FALSE(readOrder("$", p));
  TEST_ASSERT_FALSE(readOrder("$MAT,1*00", p));
  TEST_ASSERT_FALSE(readOrder("$MAT,1", p));
  TEST_ASSERT_FALSE(readOrder("hello", p));
}

int main(int, char **) {
  UNITY_BEGIN();
  RUN_TEST(shots_match_the_app);
  RUN_TEST(every_shot_comes_back);
  RUN_TEST(damaged_shots_are_refused);
  RUN_TEST(packets_come_back_or_are_refused);
  RUN_TEST(reports_match_the_app);
  RUN_TEST(orders_match_the_app);
  RUN_TEST(bad_orders_are_refused);
  return UNITY_END();
}
