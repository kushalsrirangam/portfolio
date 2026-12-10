// Contact links live on the laptop in the office (Contact section), so the
// footer only carries the copyright.
export default function Footer() {
  return (
    <footer className="relative bg-[#07070f]/80 backdrop-blur-md text-center py-5 border-t border-white/10 text-gray-400">
      <span>&copy; {new Date().getFullYear()} Kushal Sri Rangam. All rights reserved.</span>
    </footer>
  );
}
