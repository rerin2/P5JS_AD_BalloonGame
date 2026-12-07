
// 수신: 풍선 색 × 크기 비율 RGB 값 "r g b\n" → RGB LED
// 송신: "거리,버튼,가변저항1,가변저항2\r\n"

#define TRIG A4         // 초음파 송신 핀
#define ECHO A5         // 초음파 수신 핀
#define BUTTON 2        // 버튼 핀
#define VARIABLE_R1 A1  // 가변저항1: 풍선 색상(hue)
#define VARIABLE_R2 A2  // 가변저항2: 풍선 채도(saturation)
#define RedLED 11       // RGB LED (PWM)
#define GreenLED 5
#define BlueLED 3

void setup() {
  pinMode(TRIG, OUTPUT);
  pinMode(ECHO, INPUT);
  pinMode(BUTTON, INPUT);
  pinMode(VARIABLE_R1, INPUT);
  pinMode(VARIABLE_R2, INPUT);
  pinMode(RedLED, OUTPUT);
  pinMode(GreenLED, OUTPUT);
  pinMode(BlueLED, OUTPUT);
  Serial.begin(9600);
  Serial.setTimeout(50);  // parseInt() 대기시간 1초 → 0.05초

  while (Serial.available() == 0) {  // 수신값이 없는 동안 반복 실행
    Serial.println('A');             // 시리얼 통신 시작신호 전송
    delay(300);                      // 0.3초 대기
  }
}

void loop() {}

void serialEvent() {                // 이벤트함수: 수신값이 있으면 자동 호출
  int r = Serial.parseInt();        // 수신 문자열의 첫 번째 숫자
  int g = Serial.parseInt();        // 두 번째 숫자
  int b = Serial.parseInt();        // 세 번째 숫자
  while (Serial.available() > 0) {  // 남은 '\n'까지 비우기 (serialEvent 중복 호출 방지)
    if (Serial.read() == '\n')
      break;
  }

  // 애노드 공통형 RGB LED라면 255 - r 처럼 반대로 쓰기
  analogWrite(RedLED, constrain(r, 0, 255));
  analogWrite(GreenLED, constrain(g, 0, 255));
  analogWrite(BlueLED, constrain(b, 0, 255));

  delay(50);  // 초음파 측정 간격 확보

  // 초음파로 거리(cm) 측정 (반사파가 없으면 30ms 후 0 반환)
  digitalWrite(TRIG, HIGH);
  delayMicroseconds(10);
  digitalWrite(TRIG, LOW);
  int distance = pulseIn(ECHO, HIGH) * 0.017;

  int button = digitalRead(BUTTON);            // 누르면 0, 안 누르면 1
  int value_resi_1 = analogRead(VARIABLE_R1);  // 가변저항1 0~1023
  int value_resi_2 = analogRead(VARIABLE_R2);  // 0~1023

  // 송신: "거리,버튼,가변저항1,가변저항2\r\n"
  Serial.print(distance);
  Serial.print(",");
  Serial.print(button);
  Serial.print(",");
  Serial.print(value_resi_1);
  Serial.print(",");
  Serial.println(value_resi_2);
}
