const auction = document.querySelector("#auction");
if (auction) {
  async function updateBid() {
    try {
      const response = await fetch(
        "/auction-data/" + encodeURIComponent(auction.dataset.listing),
      );
      if (!response.ok) return;

      const data = await response.json();
      auction.querySelector("strong").textContent = data.state + " auction";
      document.querySelector("#bid-price").textContent = data.price;
      document.querySelector("#bid-status").textContent =
        data.count === 1 ? "1 bid" : data.count + " bids";

      const form = document.querySelector('form[action^="/bid/"]');
      if (!form) return;

      const amount = form.querySelector('input[name="amount"]');
      if (amount.value === amount.min && document.activeElement !== amount) {
        amount.value = data.minimum;
      }
      amount.min = data.minimum;
      document.querySelector("#auction-refresh").hidden = data.state !== "Closed";
      form.querySelector("button").disabled = data.state !== "Open";
    } catch {
      // Keep the last bid visible until the next poll succeeds.
    }
  }

  setInterval(updateBid, 4000);
}

const editor = document.querySelector(".editor-form");
if (editor) {
  const { type, accepts } = editor.elements;
  const schedule = editor.querySelector("[data-auction-fields]");

  function syncListingType() {
    const isAuction = type.value === "auction";
    schedule.hidden = !isAuction;
    schedule.disabled = !isAuction;
    for (const field of schedule.querySelectorAll("input")) {
      field.required = isAuction;
    }
    accepts.disabled = isAuction;
    accepts.closest("label").hidden = isAuction;
  }

  type.addEventListener("change", syncListingType);
  syncListingType();
}
