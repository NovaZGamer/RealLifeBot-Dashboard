
async function loadOwner() {
  const notice = document.getElementById("notice");

  if (new URLSearchParams(location.search).get("access") === "denied") {
    notice.textContent =
      "Access denied: only the Discord server owner can sign in.";
  }

  try {
    const response = await fetch("/api/me", {
      credentials: "same-origin"
    });

    if (!response.ok) return;

    const result = await response.json();

    document.getElementById("loginCard").classList.add("hidden");
    document.getElementById("ownerPanel").classList.remove("hidden");
    document.getElementById("loginState").textContent = "OWNER VERIFIED";
    document.getElementById("ownerName").textContent =
      result.user.username;

    const box = document.getElementById("userbox");

    if (result.user.avatar) {
      const img = document.createElement("img");
      img.src = result.user.avatar;
      img.alt = "Discord avatar";
      img.width = 25;
      img.height = 25;
      img.style.cssText =
        "border-radius:50%;vertical-align:middle;margin-right:8px";
      box.prepend(img);
    }
  } catch (error) {
    console.error("Could not load owner session", error);
  }
}

document.getElementById("logout").addEventListener("click", async () => {
  await fetch("/auth/logout", {
    method: "POST",
    credentials: "same-origin"
  });

  location.href = "/";
});

loadOwner();

