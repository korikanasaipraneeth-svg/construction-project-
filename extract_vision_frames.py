import cv2
import os

video_path = "public/intro2.mp4"
output_dir = "public/vision-frames"
os.makedirs(output_dir, exist_ok=True)

cap = cv2.VideoCapture(video_path)
total = int(cap.get(cv2.CAP_PROP_FRAME_COUNT))
N = 144

print(f"Total frames: {total}, extracting {N} frames...")

for i in range(N):
    target_frame = int(i * (total - 1) / (N - 1))
    cap.set(cv2.CAP_PROP_POS_FRAMES, target_frame)
    ret, frame = cap.read()
    if ret:
        out_path = os.path.join(output_dir, f"frame-{i+1:03d}.webp")
        cv2.imwrite(out_path, frame, [cv2.IMWRITE_WEBP_QUALITY, 80])

cap.release()
count = len(os.listdir(output_dir))
print(f"Extracted {count} frames to {output_dir}")
