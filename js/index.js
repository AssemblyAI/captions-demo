const init = () => {
  const track = document.querySelector("video track");
  const status = document.getElementById("caption-status");

  const updateStatus = () => {
    status.hidden = track.readyState === HTMLTrackElement.LOADED;
    status.textContent = track.readyState === HTMLTrackElement.ERROR
      ? "Captions could not be loaded. Reload the page to try again."
      : "Loading captions...";
  };

  track.addEventListener("load", updateStatus);
  track.addEventListener("error", updateStatus);
  track.track.mode = "showing";
  updateStatus();
};

init();
