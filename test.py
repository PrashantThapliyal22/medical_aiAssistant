import cv2
import numpy as np
import logging

logging.basicConfig(level=logging.debug)

# RTSP camera stream
rtsp_url ="rtsp://admin:Jsw%402025@192.168.0.111:554/cam/realmonitor?channel=1&subtype=0"

# rtsp://admin:Jsw%402025@192.168.0.111:554/cam/realmonitor?channel=1&subtype=0

cap = cv2.VideoCapture(rtsp_url)

# rtsp_url = "rtsp://admin:Jsw%402025@192.168.0.111:554/stream"

# cap = cv2.VideoCapture(rtsp_url, cv2.CAP_FFMPEG)

# read first frame
ret, prev_frame = cap.read()
if not ret:
    print("Camera not accessible")
    exit()

prev_frame = cv2.resize(prev_frame, (640, 480))
prev_gray = cv2.cvtColor(prev_frame, cv2.COLOR_BGR2GRAY)

while True:

    ret, frame = cap.read()
    if not ret:
        break

    frame = cv2.resize(frame, (640, 480))

    # -------------------------
    # Define Belt ROI (adjust)
    # -------------------------
    roi = frame[200:380, 50:590]

    gray = cv2.cvtColor(roi, cv2.COLOR_BGR2GRAY)
    blur = cv2.GaussianBlur(gray, (5,5), 0)

    # -------------------------
    # Frame difference
    # -------------------------
    prev_roi = prev_gray[200:380, 50:590]

    diff = cv2.absdiff(prev_roi, blur)

    _, thresh = cv2.threshold(diff, 30, 255, cv2.THRESH_BINARY)

    # -------------------------
    # Edge detection
    # -------------------------
    edges = cv2.Canny(blur, 50, 150)

    # Combine edge + motion
    combined = cv2.bitwise_or(thresh, edges)

    # -------------------------
    # Morphology clean
    # -------------------------
    kernel = np.ones((5,5),np.uint8)
    combined = cv2.dilate(combined, kernel, iterations=2)

    # -------------------------
    # Find contours
    # -------------------------
    contours, _ = cv2.findContours(combined, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)

    tear_detected = False

    for c in contours:

        area = cv2.contourArea(c)

        # ignore small noise
        if area > 1500:

            x,y,w,h = cv2.boundingRect(c)

            cv2.rectangle(roi,(x,y),(x+w,y+h),(0,0,255),2)

            cv2.putText(roi,"Possible Tear",(x,y-10),
                        cv2.FONT_HERSHEY_SIMPLEX,0.5,(0,0,255),2)

            tear_detected = True

    if tear_detected:
        print("⚠ Conveyor Belt Tear Detected")

    # draw ROI box
    cv2.rectangle(frame,(50,200),(590,380),(255,0,0),2)

    frame[200:380, 50:590] = roi

    cv2.imshow("Conveyor Monitor", frame)
    cv2.imshow("Detection", combined)

    prev_gray = cv2.cvtColor(frame, cv2.COLOR_BGR2GRAY)

    if cv2.waitKey(1) & 0xFF == 27:
        break

cap.release()
cv2.destroyAllWindows()