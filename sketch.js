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
let led = [0, 0, 0];            // 아두이노로 보낼 RGB LED 값 [r, g, b] (0~255)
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

  let rgb = getBalloonColor(hueVal, satVal);  // 가변저항 값 → 풍선 색 [r, g, b]

  // 버튼을 누르면 새 풍선
  if (button === 0) {
    popped = false;
    size = 50;
  }

  if (popped) {
    // 터진 화면
    fill(0);
    textSize(22);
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
    else {
      // 풍선 그리기
      stroke(0);
      line(width/2, height/2 + size/2, width/2, height);  // 풍선 끈
      noStroke();
      fill(rgb[0], rgb[1], rgb[2]);
      ellipse(width/2, height/2, size * 0.8, size);       // 풍선 몸통
    }
  }

  // RGB 값: 풍선 색 × 크기 비율, 터지면 꺼짐
  let k = getLedRatio(size, popped);
  for (let i = 0; i < 3; i++) {
    led[i] = int(rgb[i] * k);
  }

  // 상태 표시
  let msg = '';
  if (started === false) {
    msg = '  (연결 대기 중)';
  }
  noStroke();
  fill(0);
  textSize(16);
  text('거리: ' + distance + 'cm   색상: ' + int(hueVal) + '   채도: ' + int(satVal), width/2, 25);
  text('LED RGB: ' + nf(led[0], 3) + ', ' + nf(led[1], 3) + ', ' + nf(led[2], 3) + msg, width/2, 50);
}

// 유형4: 색상(0~360)과 채도(0~100)를 받아 풍선 색 [r, g, b]를 반환
function getBalloonColor(hue, sat) {
  let rgb = [0, 0, 0];
  let section = constrain(int(hue / 60), 0, 5);              // 60도씩 6구간 (0~5)
  let up = map(hue, section * 60, section * 60 + 60, 0, 255); // 구간 안에서 0 → 255
  let down = 255 - up;                                        // 구간 안에서 255 → 0

  switch (section) {
    case 0:                    // 빨강 → 노랑
      rgb = [255, up, 0];
      break;
    case 1:                    // 노랑 → 초록
      rgb = [down, 255, 0];
      break;
    case 2:                    // 초록 → 청록
      rgb = [0, 255, up];
      break;
    case 3:                    // 청록 → 파랑
      rgb = [0, down, 255];
      break;
    case 4:                    // 파랑 → 자홍
      rgb = [up, 0, 255];
      break;
    default:                   // 자홍 → 빨강
      rgb = [255, 0, down];
      break;
  }

  // 채도: 0이면 흰색(255), 100이면 원래 색
  for (let i = 0; i < 3; i++) {
    rgb[i] = map(sat, 0, 100, 255, rgb[i]);
  }
  return rgb;
}

// 유형4: 풍선 크기와 터짐 여부를 받아 LED 밝기 비율(0~1)을 반환
function getLedRatio(s, isPopped) {
  if (isPopped) {
    return 0;                                // 터지면 LED 꺼짐
  }
  else {
    let k = map(s, 50, 300, 0.1, 1);         // 크기 50~300 → 밝기 0.1~1
    return constrain(k, 0, 1);
  }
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
  port.write(led[0] + ' ' + led[1] + ' ' + led[2] + '\n');  // RGB 값 → 아두이노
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
