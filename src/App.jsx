import { Routes, Route } from "react-router-dom";
import Navbar from "./components/Navbar";
import Hero from "./components/Hero";
import Timeline from "./components/Timeline";
import AchievementsSection from "./components/AchievementsSection";
import ScreenTeaser from "./components/ScreenTeaser";
import Backdrop from "./office/Backdrop";
import Footer from "./components/Footer";
import projects from "./data/projects";
import ProjectDetails from "./components/pages/ProjectDetails";
import ScreenLayer, { ScreenOnly } from "./components/screens/ScreenLayer";


function Home() {
  const screenOnly = new URLSearchParams(window.location.search).get("screen-only");
  if (screenOnly) return <ScreenOnly id={screenOnly} />;
  return (
    <>
      {/* The photoreal office behind the page (rendered in Blender) */}
      <Backdrop />
      {/* Click a screen in the office to go inside it */}
      <ScreenLayer />
      <Navbar />
      {/* Sections scroll over the fixed 3D scene; the camera follows them. */}
      <main className="relative z-10 overflow-x-clip">
        {/* Each panel sits opposite the part of the office the camera shows.
            About, Projects, Skills and Contact live on the office screens;
            their sections are short teasers that take you inside. */}
        <div className="side-left"><Hero /></div>
        <div className="side-right">
          <ScreenTeaser id="about" title="About me" where="On my terminal" screen="terminal"
            text="Type a few commands to get to know me." cta="Open the terminal" />
        </div>
        <div className="side-right"><Timeline /></div>
        <div className="side-left">
          <ScreenTeaser id="projects" title="Projects" where="On my computer" screen="projects"
            text={`${projects.length} projects are waiting on the desktop.`} cta="Open the computer" />
        </div>
        <div className="side-left">
          <ScreenTeaser id="skills" title="Skills" where="On the meeting-room TV" screen="presentation"
            text="My tech stack, and where I've used each tool." cta="Watch the presentation" />
        </div>
        <div className="side-left"><AchievementsSection /></div>
        <div className="side-right">
          <ScreenTeaser id="contact" title="Contact" where="On my laptop" screen="mail"
            text="There's a note waiting for you." cta="Open the laptop" />
        </div>
        <Footer />
      </main>
    </>
  );
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/projects/:slug" element={<ProjectDetails />} />
    </Routes>
  );
}
