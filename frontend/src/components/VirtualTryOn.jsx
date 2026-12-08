import { useEffect, useRef, useState } from "react";
import { createTryOn, getTryOnStatus } from "../utils/tryOnApi.js";

const maxImageSize = 4 * 1024 * 1024;
const allowedImageTypes = ["image/jpeg", "image/png", "image/webp"];

function fileToDataUri(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error("Không thể đọc ảnh đã chọn."));
    reader.readAsDataURL(file);
  });
}

function validateImage(file, label) {
  if (!file) return `${label} chưa được chọn.`;
  if (!allowedImageTypes.includes(file.type))
    return `${label} phải là ảnh JPEG, PNG hoặc WebP.`;
  if (file.size > maxImageSize) return `${label} không được lớn hơn 4 MB.`;
  return "";
}

function waitForNextPoll(signal) {
  return new Promise((resolve, reject) => {
    const timeout = window.setTimeout(() => {
      signal.removeEventListener("abort", handleAbort);
      resolve();
    }, 2000);
    function handleAbort() {
      window.clearTimeout(timeout);
      reject(new DOMException("Request aborted", "AbortError"));
    }
    signal.addEventListener("abort", handleAbort, { once: true });
  });
}

function isTryOnGarment(product) {
  return /áo|quần|váy|đầm|jumpsuit|onesie|trang phục/i.test(
    product.category || "",
  );
}

export default function VirtualTryOn({ outfit }) {
  const [personFile, setPersonFile] = useState(null);
  const [personPreview, setPersonPreview] = useState("");
  const [category, setCategory] = useState("auto");
  const [selectedGarmentId, setSelectedGarmentId] = useState("");
  const [consent, setConsent] = useState(false);
  const [status, setStatus] = useState("idle");
  const [resultImage, setResultImage] = useState("");
  const [resultGarmentId, setResultGarmentId] = useState("");
  const [error, setError] = useState("");
  const controllerRef = useRef(null);
  const personPreviewUrlRef = useRef("");
  const wearableOutfit = outfit.filter(isTryOnGarment);
  const selectedGarment =
    wearableOutfit.find((product) => product.id === selectedGarmentId) ||
    wearableOutfit[0];

  useEffect(
    () => () => {
      controllerRef.current?.abort();
      if (personPreviewUrlRef.current)
        URL.revokeObjectURL(personPreviewUrlRef.current);
    },
    [],
  );

  function updateImageFile(event, setFile, setPreview, previewUrlRef) {
    const file = event.target.files?.[0] || null;
    controllerRef.current?.abort();
    setStatus("idle");
    if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
    previewUrlRef.current = file ? URL.createObjectURL(file) : "";
    setFile(file);
    setPreview(previewUrlRef.current);
    setError("");
    setResultImage("");
    setResultGarmentId("");
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    setResultImage("");
    setResultGarmentId("");

    const personError = validateImage(personFile, "Ảnh của bạn");
    if (personError) {
      setError(personError);
      return;
    }
    if (!selectedGarment?.image) {
      setError("Món đồ này chưa có ảnh sản phẩm để thử.");
      return;
    }
    if (!consent) {
      setError("Vui lòng xác nhận đồng ý gửi ảnh tới nhà cung cấp AI.");
      return;
    }

    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;
    setStatus("processing");

    try {
      const modelImage = await fileToDataUri(personFile);
      const garmentId = selectedGarment.id;
      const prediction = await createTryOn(
        {
          modelImage,
          garmentImage: selectedGarment.image,
          category,
          consent: true,
        },
        controller.signal,
      );

      for (let attempt = 0; attempt < 45; attempt += 1) {
        await waitForNextPoll(controller.signal);
        const result = await getTryOnStatus(prediction.id, controller.signal);
        if (result.status === "completed") {
          setResultImage(result.image);
          setResultGarmentId(garmentId);
          setStatus("completed");
          return;
        }
        if (result.status === "failed") {
          throw new Error(
            result.message || "Không thể tạo ảnh thử đồ với ảnh đã chọn.",
          );
        }
      }
      throw new Error(
        "Tạo ảnh mất nhiều thời gian hơn dự kiến. Vui lòng thử lại sau.",
      );
    } catch (requestError) {
      if (requestError.name !== "AbortError") {
        setError(requestError.message || "Không thể tạo ảnh thử đồ lúc này.");
        setStatus("idle");
      }
    } finally {
      if (controllerRef.current === controller) controllerRef.current = null;
    }
  }

  return (
    <section className="try-on-panel" aria-labelledby="try-on-title">
      <div className="try-on-heading">
        <p className="stylist-step">FASHN · THỬ ĐỒ TRỰC TUYẾN</p>
        <h3 id="try-on-title">
          Thử đồ <em>trên ảnh của bạn.</em>
        </h3>
        <p>
          Tải ảnh toàn thân chính diện, chọn một món đồ trong outfit và xem hình
          ảnh AI tạo.
        </p>
      </div>
      <form className="try-on-form" onSubmit={handleSubmit}>
        {wearableOutfit.length > 0 && (
          <label className="try-on-category">
            <span>Món đồ sẽ thử</span>
            <select
              value={selectedGarment?.id || ""}
              disabled={status === "processing"}
              onChange={(event) => {
                setSelectedGarmentId(event.target.value);
                setResultImage("");
                setResultGarmentId("");
              }}
            >
              {wearableOutfit.map((product) => (
                <option key={product.id} value={product.id}>
                  {product.name}
                </option>
              ))}
            </select>
          </label>
        )}
        {!wearableOutfit.length && (
          <p className="try-on-empty">
            Chọn áo, quần hoặc váy trong phần gợi ý của MÂY để bắt đầu thử đồ.
          </p>
        )}
        <label className="try-on-upload">
          <span>
            Ảnh của bạn <small>(JPEG, PNG hoặc WebP · tối đa 4 MB)</small>
          </span>
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            disabled={status === "processing"}
            onChange={(event) =>
              updateImageFile(
                event,
                setPersonFile,
                setPersonPreview,
                personPreviewUrlRef,
              )
            }
          />
          {personPreview && (
            <img
              className="try-on-upload-preview"
              src={personPreview}
              alt="Ảnh bạn đã chọn"
            />
          )}
        </label>

        <label className="try-on-category">
          <span>Loại trang phục</span>
          <select
            value={category}
            disabled={status === "processing"}
            onChange={(event) => setCategory(event.target.value)}
          >
            <option value="auto">Tự nhận diện</option>
            <option value="tops">Áo</option>
            <option value="bottoms">Quần / chân váy</option>
            <option value="one-pieces">Đầm / đồ liền thân</option>
          </select>
        </label>

        <label className="try-on-consent">
          <input
            type="checkbox"
            checked={consent}
            onChange={(event) => setConsent(event.target.checked)}
          />
          <span>
            Tôi đồng ý gửi ảnh này tới FASHN để tạo ảnh thử đồ và xác nhận tôi
            có quyền sử dụng ảnh.
          </span>
        </label>

        {error && (
          <p className="try-on-error" role="alert">
            {error}
          </p>
        )}
        {status === "processing" && (
          <p className="try-on-progress" role="status">
            Đang tạo ảnh thử đồ, có thể mất khoảng 10–30 giây…
          </p>
        )}
        <button
          className="button button-dark try-on-submit"
          type="submit"
          disabled={status === "processing" || !selectedGarment}
        >
          {status === "processing"
            ? "Đang xử lý…"
            : selectedGarment
              ? "Tạo ảnh thử đồ"
              : "Chọn sản phẩm để thử"}
        </button>
      </form>

      {resultImage && resultGarmentId === selectedGarment?.id && (
        <div className="try-on-result">
          <h4>Kết quả thử {selectedGarment?.name}</h4>
          <img
            src={resultImage}
            alt={`Ảnh thử ${selectedGarment?.name || "trang phục đã chọn"}`}
          />
        </div>
      )}
      <p className="try-on-privacy">
        Mỗi lượt tạo thử một món đồ và sử dụng credit FASHN. Kết quả chỉ mang
        tính tham khảo, không đảm bảo kích cỡ hoặc độ vừa vặn thực tế.
      </p>
    </section>
  );
}
