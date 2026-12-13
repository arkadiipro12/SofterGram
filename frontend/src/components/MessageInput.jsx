import { useRef, useState } from "react";
import { Image, Send, X } from "lucide-react";
import toast from "react-hot-toast";
import { useChatStore } from "../store/useChatStore";

const MAX_IMAGE_SIZE = 5 * 1024 * 1024;

const MessageInput = () => {
  const [text, setText] = useState("");
  const [imagePreview, setImagePreview] = useState(null);
  const [isSending, setIsSending] = useState(false);
  const fileInputRef = useRef(null);
  const { sendMessage } = useChatStore();

  const handleImageChange = (event) => {
    const file = event.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      toast.error("Please choose an image file");
      event.target.value = "";
      return;
    }
    if (file.size > MAX_IMAGE_SIZE) {
      toast.error("Images must be 5 MB or smaller");
      event.target.value = "";
      return;
    }

    const reader = new FileReader();
    reader.onloadend = () => {
      setImagePreview(typeof reader.result === "string" ? reader.result : null);
    };
    reader.onerror = () => toast.error("Could not read this image");
    reader.readAsDataURL(file);
  };

  const clearImage = () => {
    setImagePreview(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleSendMessage = async (event) => {
    event.preventDefault();
    if ((!text.trim() && !imagePreview) || isSending) return;

    setIsSending(true);
    try {
      const sent = await sendMessage({ text: text.trim(), image: imagePreview });
      if (sent) {
        setText("");
        clearImage();
      }
    } finally {
      setIsSending(false);
    }
  };

  return (
    <div className="tg-composer">
      {imagePreview && (
        <div className="mb-3 flex items-center gap-3">
          <img src={imagePreview} alt="Attachment preview" className="h-16 w-16 rounded-lg object-cover" />
          <button type="button" className="tg-icon-button" onClick={clearImage} aria-label="Remove image">
            <X size={18} />
          </button>
        </div>
      )}

      <form onSubmit={handleSendMessage} className="flex items-center gap-2">
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={handleImageChange}
        />
        <button type="button" className="tg-icon-button" onClick={() => fileInputRef.current?.click()} aria-label="Attach image">
          <Image size={21} />
        </button>
        <input
          type="text"
          className="tg-composer-input"
          placeholder="Message…"
          aria-label="Write a message"
          value={text}
          maxLength={5000}
          onChange={(event) => setText(event.target.value)}
        />
        <button
          type="submit"
          className="tg-send-button"
          disabled={(!text.trim() && !imagePreview) || isSending}
          aria-label="Send message"
        >
          <Send size={18} />
        </button>
      </form>
    </div>
  );
};

export default MessageInput;
