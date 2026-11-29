import { X } from "lucide-react";
import ProfileCard from "../UserProfileCard/UserProfileCard";

interface ModalType {
  open: boolean;
  setOpen: (open: boolean) => void;
}

const UserModles = ({ open, setOpen }: ModalType) => (
  <>
    {open && (
      <div
        className="fixed inset-0 z-[999] flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm animate-fadeIn"
        onClick={() => setOpen(false)}
      >
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="profile-dialog-title"
          className="relative max-h-[calc(100dvh-2rem)] w-full max-w-xl overflow-y-auto rounded-2xl border border-slate-700 bg-slate-900 p-5 shadow-2xl animate-slideUp sm:p-6"
          onClick={(event) => event.stopPropagation()}
        >
          <button
            type="button"
            aria-label="Close profile details"
            className="absolute right-4 top-4 rounded-lg p-2 text-slate-400 transition-colors hover:bg-slate-800 hover:text-white"
            onClick={() => setOpen(false)}
          >
            <X size={22} />
          </button>
          <ProfileCard />
        </div>
      </div>
    )}
  </>
);

export default UserModles;
