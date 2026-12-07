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
let speed = 2;                  // 풍선이 부푸는 속도 (키보드 1, 2, 3)
let popped = false;             // 풍선이 터졌는지
let led = [0, 0, 0];            // 아두이노로 보낼 RGB LED 값 [r, g, b] (0~255)
let started = false;            // 핸드셰이킹 시작 여부
let pieceX = [];                // 터진 조각들의 x 좌표
let pieceY = [];                // 터진 조각들의 y 좌표
let pieceVX = [];               // 터진 조각들의 x 방향 속도
let pieceVY = [];               // 터진 조각들의 y 방향 속도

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
    newBalloon();
  }

  if (popped) {
    // 터진 화면
    drawPieces(rgb);
    fill(0);
    textSize(22);
    text('펑! 버튼(또는 r키)을 누르면 새 풍선', width/2, height/2);
  }
  else {
    // 손과의 거리에 따라 3구간 (0은 측정 실패 → 멀리 있는 것으로 처리)
    if (distance > 0 && distance < 20) {         // 가까우면 풍선이 커짐
      size += speed;
    }
    else if (distance >= 20 && distance < 40) {  // 중간 거리면 크기 유지
      // 아무것도 하지 않음
    }
    else {                                       // 멀면 바람이 조금씩 빠짐
      size -= 0.5;
    }
    size = constrain(size, 50, 400);

    if (size > 300) {  // 너무 커지면 터짐
      popBalloon();
    }
    else {
      drawBalloon(width/2, height/2, size, rgb);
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
  text('거리: ' + distance + 'cm   색상: ' + int(hueVal) + '   채도: ' + int(satVal) + '   속도: ' + speed, width/2, 25);
  text('LED RGB: ' + nf(led[0], 3) + ', ' + nf(led[1], 3) + ', ' + nf(led[2], 3) + msg, width/2, 50);
  text('압력', 125, 80);
  drawGauge(150, 72, 200, map(size, 50, 300, 0, 1));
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

// 유형2: 위치(x, y), 크기(s), 색(rgb)을 받아 풍선을 그림
function drawBalloon(x, y, s, rgb) {
  stroke(0);
  strokeWeight(1);
  line(x, y + s/2, x, height);                // 풍선 끈 (선)
  noStroke();
  fill(rgb[0], rgb[1], rgb[2]);
  ellipse(x, y, s * 0.8, s);                  // 풍선 몸통 (원)
  noFill();
  stroke(255, 255, 255, 180);
  strokeWeight(s * 0.04);
  arc(x, y, s * 0.55, s * 0.75, radians(200), radians(250));  // 풍선 반사광 (원호)
  strokeWeight(1);
}

// 유형2: 위치(x, y), 폭(w), 비율(ratio)을 받아 압력 게이지를 그림
function drawGauge(x, y, w, ratio) {
  ratio = constrain(ratio, 0, 1);
  noStroke();
  if (ratio < 0.5) {          // 안전: 초록
    fill(0, 200, 0);
  }
  else if (ratio < 0.8) {     // 주의: 노랑
    fill(255, 200, 0);
  }
  else {                      // 위험: 빨강
    fill(255, 0, 0);
  }
  rect(x, y, w * ratio, 15);  // 게이지 (사각형)
  stroke(0);
  noFill();
  rect(x, y, w, 15);          // 게이지 테두리
}

// 유형2: 터진 위치(x, y)를 받아 조각들을 배열에 만듦
function makePieces(x, y) {
  for (let i = 0; i < 20; i++) {
    pieceX[i] = x;
    pieceY[i] = y;
    pieceVX[i] = random(-5, 5);
    pieceVY[i] = random(-6, 3);
  }
}

// 유형2: 풍선 색(rgb)을 받아 터진 조각들을 움직이며 그림
function drawPieces(rgb) {
  noStroke();
  fill(rgb[0], rgb[1], rgb[2]);
  for (let i = 0; i < pieceX.length; i++) {
    pieceX[i] += pieceVX[i];
    pieceY[i] += pieceVY[i];
    pieceVY[i] += 0.2;                        // 중력
    rect(pieceX[i], pieceY[i], 10, 10);
  }
}

function popBalloon() {         // 풍선 터뜨리기
  popped = true;
  makePieces(width/2, height/2);
}

function newBalloon() {         // 새 풍선
  popped = false;
  size = 50;
}

// 유형2: RGB 값 3개를 받아 아두이노로 송신
function sendRGB(r, g, b) {
  port.write(r + ' ' + g + ' ' + b + '\n');
}

function mousePressed() {       // 이벤트함수: 마우스로 풍선을 클릭하면 터짐
  let d = dist(mouseX, mouseY, width/2, height/2);
  if (popped === false && d < size/2) {
    popBalloon();
  }
}

function keyPressed() {         // 이벤트함수: r = 새 풍선, 1/2/3 = 부푸는 속도
  switch (key) {
    case 'r':
      newBalloon();
      break;
    case '1':
      speed = 1;
      break;
    case '2':
      speed = 2;
      break;
    case '3':
      speed = 4;
      break;
    default:
      break;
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
  sendRGB(led[0], led[1], led[2]);  // RGB 값 → 아두이노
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
