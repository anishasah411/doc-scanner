import { uploadFile } from "./firebase";
import * as pdfjsLib from "pdfjs-dist/build/pdf";

/* ---------------- PDF.js worker (CDN) ---------------- */
pdfjsLib.GlobalWorkerOptions.workerSrc =
  `https://cdnjs.cloudflare.com/ajax/libs/pdf.js/${pdfjsLib.version}/pdf.worker.min.js`;

/* ---------------- Wait for OpenCV.js to load safely ---------------- */
function waitForOpenCV() {
  return new Promise((resolve) => {
    const check = () => {
      if (window.cv && window.cv.imread) resolve();
      else setTimeout(check, 100);
    };
    check();
  });
}

/* ======================= Upload Component ======================= */
export default function Upload({ setOriginal, setProcessed, user }) {
  const handleFile = async (e) => {
    const file = e.target.files[0];
    if (!file || !user) return;

    /* ======================= PDF Upload ======================= */
    if (file.type === "application/pdf") {
      const buffer = await file.arrayBuffer();
      const pdf = await pdfjsLib.getDocument({ data: buffer }).promise;
      const page = await pdf.getPage(1);

      const viewport = page.getViewport({ scale: 2 });
      const canvas = document.createElement("canvas");
      const ctx = canvas.getContext("2d");

      canvas.width = viewport.width;
      canvas.height = viewport.height;

      await page.render({ canvasContext: ctx, viewport }).promise;

      const imgUrl = canvas.toDataURL("image/png");
      setOriginal(imgUrl);

      await waitForOpenCV();
      const cropped = await autoCrop(imgUrl);
      setProcessed(cropped);

      /* Upload rasterized PDF page as image */
      const blob = await (await fetch(imgUrl)).blob();
      const imageFile = new File([blob], "page1.png", { type: "image/png" });

      await uploadFile(imageFile, user.uid, cropped);
    }

    /* ======================= Image Upload ======================= */
    else {
      const url = URL.createObjectURL(file);
      setOriginal(url);

      await waitForOpenCV();
      const cropped = await autoCrop(url);
      setProcessed(cropped);

      await uploadFile(file, user.uid, cropped);
    }
  };

  return (
    <input
      type="file"
      accept="image/*,application/pdf"
      onChange={handleFile}
    />
  );
}

/* ======================= Auto Crop (OpenCV.js) ======================= */
export async function autoCrop(imgUrl) {
  return new Promise((resolve) => {
    const img = new Image();
    img.src = imgUrl;

    img.onload = () => {
      try {
        const mat = cv.imread(img);

        let gray = new cv.Mat();
        cv.cvtColor(mat, gray, cv.COLOR_RGBA2GRAY);

        let blur = new cv.Mat();
        cv.GaussianBlur(gray, blur, new cv.Size(5, 5), 0);

        let edges = new cv.Mat();
        cv.Canny(blur, edges, 75, 200);

        let contours = new cv.MatVector();
        let hierarchy = new cv.Mat();
        cv.findContours(edges, contours, hierarchy, cv.RETR_LIST, cv.CHAIN_APPROX_SIMPLE);

        let maxArea = 0;
        let pageContour = null;

        for (let i = 0; i < contours.size(); i++) {
          const cnt = contours.get(i);
          const peri = cv.arcLength(cnt, true);
          const approx = new cv.Mat();
          cv.approxPolyDP(cnt, approx, 0.02 * peri, true);

          if (approx.rows === 4) {
            const area = cv.contourArea(approx);
            if (area > maxArea) {
              maxArea = area;
              pageContour = approx;
            }
          }
        }

        /* ---- Fail-safe fallback ---- */
        if (!pageContour) {
          resolve(imgUrl);
          mat.delete(); gray.delete(); blur.delete(); edges.delete();
          contours.delete(); hierarchy.delete();
          return;
        }

        /* ---- Order points ---- */
        const pts = [];
        for (let i = 0; i < 4; i++) {
          pts.push({
            x: pageContour.intPtr(i, 0)[0],
            y: pageContour.intPtr(i, 0)[1],
          });
        }

        pts.sort((a, b) => a.y - b.y);
        const top = pts.slice(0, 2).sort((a, b) => a.x - b.x);
        const bottom = pts.slice(2, 4).sort((a, b) => b.x - a.x);
        const ordered = [top[0], top[1], bottom[0], bottom[1]];

        const widthA = Math.hypot(
          ordered[2].x - ordered[3].x,
          ordered[2].y - ordered[3].y
        );
        const widthB = Math.hypot(
          ordered[1].x - ordered[0].x,
          ordered[1].y - ordered[0].y
        );
        const maxWidth = Math.max(widthA, widthB);

        const heightA = Math.hypot(
          ordered[1].x - ordered[2].x,
          ordered[1].y - ordered[2].y
        );
        const heightB = Math.hypot(
          ordered[0].x - ordered[3].x,
          ordered[0].y - ordered[3].y
        );
        const maxHeight = Math.max(heightA, heightB);

        const srcTri = cv.matFromArray(4, 1, cv.CV_32FC2, [
          ordered[0].x, ordered[0].y,
          ordered[1].x, ordered[1].y,
          ordered[2].x, ordered[2].y,
          ordered[3].x, ordered[3].y,
        ]);

        const dstTri = cv.matFromArray(4, 1, cv.CV_32FC2, [
          0, 0,
          maxWidth - 1, 0,
          maxWidth - 1, maxHeight - 1,
          0, maxHeight - 1,
        ]);

        const M = cv.getPerspectiveTransform(srcTri, dstTri);
        const dst = new cv.Mat();
        cv.warpPerspective(mat, dst, M, new cv.Size(maxWidth, maxHeight));

        const canvas = document.createElement("canvas");
        cv.imshow(canvas, dst);

        const croppedUrl = canvas.toDataURL("image/png");

        mat.delete(); gray.delete(); blur.delete(); edges.delete();
        contours.delete(); hierarchy.delete(); pageContour.delete();
        srcTri.delete(); dstTri.delete(); M.delete(); dst.delete();

        resolve(croppedUrl);
      } catch (err) {
        console.error(err);
        resolve(imgUrl);
      }
    };

    img.onerror = () => resolve(imgUrl);
  });
}


