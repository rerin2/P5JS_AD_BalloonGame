// p5.js(인터럽트 방식, 아두이노→P5.js 핸드셰이킹): 풍선 RGB
// 초음파 센서에 손을 가까이 대면 풍선이 커지고, 너무 커지면 터짐 / 버튼을 누르면 새 풍선
// 가변저항1 = 풍선 색상(hue), 가변저항2 = 풍선 채도(saturation)
// 수신: "거리,버튼,가변저항1,가변저항2" / 송신: 풍선 색 × 크기 비율 "r g b\n"

let port = new p5.WebSerial();  // 시리얼 통신을 위한 객체 생성
let distance = 100;             // 초음파 거리값 (cm)
let button = 1;                 // 버튼값 (누르면 0)
let hueVal = 0;                 // 풍선 색상 (0~360)
let satVal = 100;               // 풍선 채도 (0~100)
let size = 50;                  // 풍선 크기
let popped = false;             // 풍선이 터졌는지
let r = 0, g = 0, b = 0;        // 아두이노로 보낼 RGB LED 값 (0~255)
let started = false;            // 핸드셰이킹 시작 여부

function setup() {
  createCanvas(500, 500);
  textAlign(CENTER, CENTER);
  port.getPorts();                     // 포트 사용 가능 여부 확인
  port.on('noport', makePortButton);   // 기존 선택한 포트가 없으면 makePortButton() 호출
  port.on('portavailable', openPort);  // 사용 가능한 포트가 있으면 openPort() 자동 호출
  port.on('data', serialEvent);        // 수신값이 있으면 serialEvent() 자동 호출
}

function draw() {
  background(200, 230, 255);

  // h:    0     1     2     3     4     5     6
  // 색:  빨강  노랑  초록  청록  파랑  자홍  빨강
  // 0=빨강, 60=노랑, 120=초록, 180=청록, 240=파랑, 300=자홍, 360=빨강
  let h = hueVal / 60;                              // 0~6
  let cr = constrain(abs(h - 3) - 1, 0, 1) * 255;   // 빨강 성분  가운데에서 멀수록 빨간색
  let cg = constrain(2 - abs(h - 2), 0, 1) * 255;   // 초록 성분  2에 가까울수록 초록색
  let cb = constrain(2 - abs(h - 4), 0, 1) * 255;   // 파랑 성분  4에 가까울수록 파랑색

  // 가변저항2(채도 0~100): 0이면 흰색, 100이면 원래 색
  cr = map(satVal, 0, 100, 255, cr);  // 채도가 0이면 출발점인 255 나옴(색이 없음)
  cg = map(satVal, 0, 100, 255, cg);
  cb = map(satVal, 0, 100, 255, cb);

  // 버튼을 누르면 새 풍선
  if (button === 0) {
    popped = false;
    size = 50;
  }

  if (popped) {
    // 터진 화면
    fill(0);
    textSize(25);
    text('펑! 버튼을 누르면 새 풍선', width/2, height/2);
  }
  else {
    // 손이 20cm 안에 있으면 풍선이 커지고, 멀어지면 바람이 조금씩 빠짐 (0은 측정 실패)
    if (distance > 0 && distance < 20) {
      size += 2;
    }
    else if (size > 50) {
      size -= 0.5;
    }

    if (size > 300) {  // 너무 커지면 터짐
      popped = true;
    }

    // 풍선 그리기
    stroke(0);
    line(width/2, height/2 + size/2, width/2, height);  // 풍선 끈
    noStroke();
    fill(cr, cg, cb);
    ellipse(width/2, height/2, size * 0.8, size);       // 풍선 몸통
  }

  // RGB 값: 풍선 색 × 크기 비율(50~300 → 0.1~1), 터지면 꺼짐
  let k = popped ? 0 : constrain(map(size, 50, 300, 0.1, 1), 0, 1); // LED 밝기 계산
  r = int(cr * k);
  g = int(cg * k);
  b = int(cb * k);

  // 상태 표시
  fill(0);
  textSize(16);
  text('거리: ' + distance + 'cm   색상: ' + int(hueVal) + '   채도: ' + int(satVal), width/2, 25);
  text('LED RGB: ' + nf(r, 3) + ', ' + nf(g, 3) + ', ' + nf(b, 3) + (started ? '' : '  (연결 대기 중)'), width/2, 50);
}

function serialEvent() {     // 수신값이 있으면 자동 호출
  let str = port.readLine(); // 개행까지의 수신 문자열 읽기
  if (!str) return;          // 한 줄이 다 오지 않았으면 빠져나가기
  str = str.trim();          // 공백, 줄바꿈 문자 삭제 (p5.js 2.x: trim() 대신 문자열.trim())

  if (str === 'A') {         // 아두이노의 시작신호
    if (started) return;     // 이미 시작했으면 남은 'A'는 무시 (응답 중복 방지)
    started = true;
    console.log('핸드셰이킹 시작!');
  }
  else {
    let value = str.split(',');   // 콤마로 나눠서 배열에 저장 (p5.js 2.x: split() 대신 문자열.split())
    if (value.length == 4) {      // 값이 4개일 때만 적용 (깨진 값은 버림)
      distance = int(value[0]);
      button = int(value[1]);
      hueVal = map(float(value[2]), 0, 1023, 0, 360); // 색상 
      satVal = map(float(value[3]), 0, 1023, 0, 100); // 채도
    }
  }
  port.write(r + ' ' + g + ' ' + b + '\n');  // RGB 값 → 아두이노
}

function makePortButton() {                    // 포트 첫 연결 시 포트 선택 버튼 생성
  let portButton = createButton('포트 선택');  // 버튼 생성
  portButton.mousePressed(choosePort);         // 버튼 누르면 choosePort() 자동 호출
  function choosePort() {                      // 콜백함수
    port.requestPort();                        // 시리얼 포트 선택창 오픈
  }
}

function openPort() {                    // 콜백함수
  port.open().then(initiateSerial);      // 포트를 오픈 후 initiateSerial() 자동 호출
  function initiateSerial() {            // 콜백함수
    console.log('포트 오픈');
  }
}
