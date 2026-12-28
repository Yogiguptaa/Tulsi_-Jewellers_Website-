/**
 * English UI dictionary. This object defines the canonical key set —
 * `hi.ts` must implement every key (TypeScript enforces it).
 *
 * Keys are dot-namespaced: nav.*, header.*, footer.*, etc.
 */
export const en = {
  /* Common actions */
  "common.call": "Call",
  "common.whatsapp": "WhatsApp",
  "common.close": "Close",
  "common.menu": "Menu",
  "common.loading": "Loading…",
  "common.share": "Share",
  "common.copyLink": "Copy link",
  "common.linkCopied": "Link copied",
  "common.backToHome": "Back to home",
  "common.viewAll": "View all",
  "common.enquire": "Enquire",
  "common.visitStore": "Visit our store",
  "common.notAvailable": "Not available",
  "common.yes": "Yes",
  "common.no": "No",

  /* Navigation */
  "nav.home": "Home",
  "nav.collections": "Collections",
  "nav.designs": "Popular Designs",
  "nav.rates": "Gold & Silver Rates",
  "nav.scheme": "Gold Saving Scheme",
  "nav.gems": "Gems / Ratna",
  "nav.visit": "Visit Us",
  "visit.openNow": "Open now",
  "visit.closedNow": "Closed right now",
  "visit.closesAt": "closes {time}",
  "visit.opensAt": "opens {when} at {time}",
  "visit.today": "today",
  "visit.tomorrow": "tomorrow",
  "visit.hoursNote": "Call the showroom to confirm today's timings.",
  "visit.bookTitle": "Book a showroom visit",
  "visit.bookBody": "Pick a day and a time, and we will confirm on WhatsApp or by phone. Nothing is confirmed until we reply.",
  "visit.bookDay": "Preferred day",
  "visit.bookSlot": "Preferred time",
  "visit.bookSubmit": "Send visit request",
  "visit.bookWhatsapp": "Send on WhatsApp instead",
  "visit.bookConfirm": "We will confirm on WhatsApp/phone",
  "visit.bookClosed": "The showroom is closed on Sundays — pick another day.",
  "visit.bookPlaceholder": "Not set up yet — call or WhatsApp the showroom to fix a time.",
  "search.paletteTitle": "Search or jump to",
  "search.paletteHint": "Type to search products, collections, guides and pages.",
  "search.recent": "Recent searches",
  "search.noResults": "Nothing matched. Try a different word, or WhatsApp the showroom.",
  "search.open": "Search",
  "compare.title": "Compare",
  "compare.add": "Add to compare",
  "compare.remove": "Remove from compare",
  "compare.selected": "{count} selected (up to 3)",
  "compare.hint": "Tick up to three pieces to compare purity, weight and price side by side.",
  "compare.clear": "Clear comparison",
  "compare.field": "Field",
  "compare.availability": "Availability",
  "compare.price": "Price",
  "wishlist.share": "Share this list on WhatsApp",
  "wishlist.shareNote": "Opens WhatsApp with your saved pieces named. Nothing is sent until you press send.",
  "rates.shareImage": "Share today's rate",
  "rates.shareText": "Send on WhatsApp",
  "scheme.calcTitle": "Instalment total",
  "scheme.calcBody": "Multiply your monthly amount by the number of instalments to see what you would pay in total. No bonus, benefit or discount figure is shown here.",
  "scheme.calcMonthly": "Monthly amount (₹)",
  "scheme.calcMonths": "Number of instalments",
  "scheme.calcTotal": "Total instalments",
  "scheme.calcBenefitNote": "Benefit details available at the store — what you receive at redemption is written on your scheme card.",
  "product.askWhatsapp": "Ask about this piece",
  "nav.contact": "Contact",
  "nav.about": "About Us",
  "nav.faq": "FAQ",
  "nav.wishlist": "Wishlist",
  "nav.gallery": "Gallery",

  /* Gallery */
  "gallery.kicker": "From our Google profile",
  "gallery.title": "Photo & Video Gallery",
  "gallery.subtitle":
    "Photos and videos from Tulsi Jewellers, grouped by jewellery type. The newest items come first.",
  "gallery.filterCategory": "Category",
  "gallery.filterMedia": "Media type",
  "gallery.allCategories": "All",
  "gallery.allMedia": "All Media",
  "gallery.photosOnly": "Photos Only",
  "gallery.videosOnly": "Videos Only",
  "gallery.photo": "Photo",
  "gallery.video": "Video",
  "gallery.updated": "Added {date}",
  "gallery.emptyTitle": "Photos and videos are on the way",
  "gallery.emptyBody":
    "New photos and videos from our Google Business Profile will appear here, grouped by category.",
  "gallery.emptyFilter": "Nothing matches this filter yet. Choose another category or media type.",
  "gallery.category.rings": "Rings",
  "gallery.category.necklaces": "Necklaces",
  "gallery.category.earrings": "Earrings",
  "gallery.category.bangles": "Bangles",
  "gallery.category.bracelets": "Bracelets",
  "gallery.category.mangalsutras": "Mangalsutras",
  "gallery.category.other": "Other",

  /* Header */
  "header.searchPlaceholder": "Search gold, silver, gems…",
  "header.search": "Search",
  "header.wishlist": "Wishlist",
  "header.language": "Change language",
  "header.themeToNight": "Switch to night theme",
  "header.themeToDay": "Switch to day theme",
  "intro.skip": "Skip intro",
  "header.switchToHindi": "हिंदी",
  "header.switchToEnglish": "English",
  "header.skipToContent": "Skip to main content",
  "header.openMenu": "Open menu",
  "header.closeMenu": "Close menu",

  /* Mega menu */
  "mega.title": "Collections",
  "mega.viewAll": "Browse all collections",

  /* Footer */
  "footer.contact": "Contact",
  "footer.hours": "Opening hours",
  "footer.address": "Address",
  "footer.email": "Email",
  "footer.quickLinks": "Quick links",
  "footer.policies": "Policies",
  "footer.guides": "Jewellery guides",
  "footer.follow": "Follow us",
  "footer.deliveryTitle": "Delivery",
  "footer.rights": "© {year} Tulsi Jewellers. All rights reserved.",
  "footer.photoCredits": "Photos & videos",
  "footer.areaNote": "Jewellery showroom in Hansapuri, Nagpur",
  "footer.tagline": "आपका विश्वास, हमारी पहचान",

  /* Mobile bottom bar */
  "mobile.home": "Home",
  "mobile.collections": "Collections",
  "mobile.rates": "Rates",
  "mobile.whatsapp": "WhatsApp",
  "mobile.visit": "Visit",

  /* Floating widgets */
  "rates.viewRates": "View Rates",
  "whatsapp.fab": "Chat on WhatsApp",

  /* Errors / 404 */
  "notFound.title": "Page not found",
  "notFound.body":
    "The page you are looking for does not exist or has moved.",
  "error.title": "Something went wrong",
  "error.body":
    "Please try again. If the problem keeps happening, contact Tulsi Jewellers.",
  "error.retry": "Try again",

  /* Common — extended */
  "common.submit": "Send enquiry",
  "common.sending": "Sending…",
  "common.required": "Required",
  "common.optional": "Optional",
  "common.readMore": "Read more",
  "common.showAll": "Show all",
  "common.showLess": "Show less",
  "common.name": "Your name",
  "common.phone": "Phone number",
  "common.email": "Email (optional)",
  "common.message": "Message",
  "common.directions": "Get directions",
  "common.callNow": "Call now",
  "common.home": "Home",
  "common.price": "Price",
  "common.from": "from",
  "common.thankYou": "Thank you",
  "common.back": "Back",
  "common.next": "Next",
  "common.filteredBy": "Filtered by",

  /* Home page */
  "home.heroKicker": "Jewellery showroom • Hansapuri, Nagpur",
  "home.explore": "Explore Collection",
  "home.viewRates": "View Gold & Silver Rates",
  "home.whatsapp": "WhatsApp Us",
  "home.heroTitle": "Gold, silver and gems in Hansapuri, Nagpur",
  "home.heroBody":
    "A jewellery showroom in Hansapuri, Nagpur, with gold jewellery, gold coins and biscuits, silver, fancy jewellery and a gems (ratna) collection — plus a monthly gold saving scheme starting from ₹499.",
  "home.trustTitle": "Why visit Tulsi Jewellers",
  "home.trustSubtitle": "A few things worth knowing before you visit.",
  "home.collectionsTitle": "Our collections",
  "home.collectionsSubtitle": "Six listed collections, from gold jewellery to the ratna range.",
  "home.featuredKicker": "From the counter",
  "home.featuredTitle": "Featured pieces",
  "home.featuredSubtitle": "A look at the kinds of items the showroom carries.",
  "home.ratesTitle": "Today's gold & silver rate",
  "home.ratesSubtitle": "Today's rate, with its source and the time it was updated.",
  "home.schemeTitle": "Gold Saving Scheme",
  "home.schemeBody":
    "Save a fixed amount every month towards the jewellery of your choice. The scheme starts from ₹499 and full terms are shared at the showroom. No online payments are taken on this website.",
  "home.schemeCta": "See how the scheme works",
  "home.visitTitle": "Visit the showroom",
  "home.visitBody":
    "Come in, see the pieces in person and talk to us directly. Call or message before you visit and we will keep the items you want to see ready.",
  "home.faqTitle": "Common questions",
  "home.faqSubtitle": "Straight answers about the store, the collections, delivery and rates.",
  "home.guidesTitle": "Jewellery guides",
  "home.guidesSubtitle": "Plain-language explanations of purity, hallmarking, gems and care.",
  "home.deliveryTitle": "Delivery",
  "home.reviewsTitle": "What customers say",
  "home.reviewsSubtitle":
    "The hands-on experience of buying from a neighbourhood showroom, told by the people who visit us.",

  /* Catalogue */
  "catalogue.searchPlaceholder": "Search gold, silver, gems…",
  "catalogue.searchLabel": "Search the catalogue",
  "catalogue.clearSearch": "Clear search",
  "catalogue.filters": "Filters",
  "catalogue.showResults": "Show {count} items",
  "catalogue.quickView": "Quick view",
  "catalogue.quickViewClose": "Close quick view",
  "catalogue.sortBy": "Sort by",
  "catalogue.clearAll": "Clear all",
  "catalogue.any": "Any",
  "catalogue.filterMetal": "Metal",
  "catalogue.filterPurity": "Purity",
  "catalogue.filterFor": "For",
  "catalogue.filterOccasion": "Occasion",
  "catalogue.filterAvailability": "Availability",
  "catalogue.filterStone": "Stone",
  "catalogue.browseByType": "Browse by type",
  "catalogue.itemSingular": "item",
  "catalogue.itemPlural": "items",
  "catalogue.noResultsTitle": "No items match these filters",
  "catalogue.noResultsBody":
    "Try removing a filter, or ask us directly — the showroom carries more than this website lists.",
  "catalogue.emptyTitle": "New designs arriving",
  "catalogue.emptyBody":
    "Visit our showroom or WhatsApp us to see our latest designs.",
  "catalogue.emptyCta": "Message us on WhatsApp",
  "catalogue.priceOnEnquiry": "Price on enquiry",
  "catalogue.purity": "Purity",
  "catalogue.weight": "Approx. weight",
  "catalogue.itemCode": "Item code",
  "catalogue.viewDetails": "View details",
  "catalogue.enquireShort": "Enquire",
  "catalogue.enquireWhatsapp": "Enquire on WhatsApp",
  "catalogue.enquireCall": "Call the showroom",
  "catalogue.wishlistAdd": "Add to wishlist",
  "catalogue.wishlistRemove": "Remove from wishlist",
  "catalogue.availability": "Availability",
  "catalogue.description": "Description",
  "catalogue.specifications": "Details",
  "catalogue.related": "You may also like",
  "catalogue.backToCollections": "Back to collections",
  "catalogue.notFoundTitle": "Item not found",
  "catalogue.notFoundBody":
    "This item is no longer listed. Browse the collections or ask us on WhatsApp.",
  "catalogue.shareItem": "Share this item",
  "catalogue.galleryLabel": "Photo {index} of {total}",
  "catalogue.stoneDetails": "Stone details",
  "catalogue.allItems": "All items",
  "catalogue.typeChipsLabel": "Jewellery types",
  "catalogue.viewTypeAll": "View all {type}",

  /* Collections */
  "collections.title": "Collections",
  "collections.kicker": "What the showroom carries",
  "collections.subtitle":
    "Gold jewellery, gold coins and biscuits, silver jewellery, fancy jewellery and a gems (ratna) collection.",
  "collections.count": "{count} listings",
  "collections.explore": "Explore collection",

  /* Collection design wall */
  "designStyles.kicker": "Design styles",
  "designStyles.title": "Designs in this collection",
  "designStyles.note":
    "A wall of styles the showroom works in. The photographs show the design; the pieces at the counter change, so ask us what is available today.",
  "designStyles.count": "{count} photographs",
  "designStyles.more": "Show {count} more designs",
  "designStyles.allShown": "You have seen every design in this collection.",
  "designStyles.ask": "Ask what is at the counter",
  "designStyles.video": "Video",

  /* Wishlist */
  "wishlist.title": "Wishlist",
  "wishlist.subtitle": "Items you have saved in this browser.",
  "wishlist.emptyTitle": "Your wishlist is empty",
  "wishlist.emptyBody": "Tap the heart on any item to save it here. Saved items stay on this device only.",
  "wishlist.localNote":
    "Your wishlist is stored in this browser only — it is not sent to us and needs no account.",
  "wishlist.clear": "Clear wishlist",
  "wishlist.cleared": "Wishlist cleared",
  "wishlist.itemCount": "{count} saved",
  "wishlist.missing": "Some saved items are no longer listed and were skipped.",

  /* Rates */
  "home.trendingKicker": "Design inspiration",
  "home.trendingTitle": "Trending styles",
  "home.trendingNote":
    "Popular designs. What is on the counter changes often: message us to see the latest.",
  "home.trendingAsk": "Enquire on WhatsApp",
  "home.designsSeeAll": "See popular designs",

  /* Bangles */
  "bangles.kicker": "The bangle room",
  "bangles.title": "Kadas, enamel and stone-set gold",
  "bangles.note":
    "Four directions customers keep asking for by name. What is on the counter changes every week, so ask us before you visit.",
  "bangles.cta": "See the gold collection",
  "bangles.ask": "Ask about bangles",
  "bangles.footnote":
    "Popular designs. What is on the counter changes often: message us to see the latest. Every photograph is credited on the image-credits page.",

  /* Craftsmanship */
  "craft.kicker": "The workshop",
  "craft.title": "The Art of Fine Craftsmanship",
  "craft.subtitle": "The skill, precision and tradition behind fine jewellery.",
  "craft.creditsLabel": "Source and licence for these photographs",
  "craft.ask": "Ask about a custom piece",
  "craft.designs": "See popular designs",

  "rates.title": "Gold & Silver Rates",
  "rates.kicker": "Gold & silver today",
  "rates.subtitle":
    "Today's rate in rupees, with its source and the time it was updated. Making charges vary by design and quality and are finalised at the shop.",
  "rates.spotSource": "Spot price source:",
  "rates.asOn": "As on",
  "rates.source": "Source",
  "rates.sources": "Sources",
  "rates.sourceUnavailable": "Source not stated",
  "rates.shopRate": "Shop rate – updated {time}",
  "rates.ratePendingApproval": "Rate update awaiting approval at the showroom",
  "rates.session": "Session",
  "rates.change": "Change",
  "rates.makingUnstated": "Making charges not included",
  "rates.unavailable": "Rate unavailable",
  "rates.disclaimerTitle": "What this rate does and does not include",
  "rates.historyTitle": "Rate history",
  "rates.historySubtitle": "Day by day, the gold and silver rate we have published.",
  "rates.calculatorTitle": "Metal value calculator",
  "rates.calculatorSubtitle":
    "Estimate the metal value of a piece from today's published rate. This is an estimate, never a quotation.",
  "rates.viewHistory": "View rate history",
  "rates.openCalculator": "Open the calculator",
  "rates.tickerLabel": "Today's rate",
  "rates.staleNotice": "Latest verified rate temporarily unavailable",
  "rates.noData":
    "Today's rate is being updated. Please call or WhatsApp us for the current rate.",
  "rates.staleConfirm": "Please confirm today's rate at the store.",
  "rates.updating": "Updating",
  "rates.notConfiguredNote":
    "If today's rate is not on the page, call or WhatsApp us and we will tell you the current rate.",
  "rates.noValue": "—",
  "rates.unitPer10g": "per 10 g",
  "rates.unitPerKg": "per kg",
  "rates.historyEmpty": "No rate history has been recorded yet.",
  "rates.historyEmptyBody":
    "Rates appear here as they are published each day. In the meantime, please call or WhatsApp us for the current rate.",
  "rates.historyRange": "Showing the last {days} days",
  "rates.date": "Date",
  "rates.seriesGold999": "Gold 999 / 24K (per 10 g)",
  "rates.seriesGold916": "Gold 916 / 22K (per 10 g)",
  "rates.seriesGold833": "Gold 833 / 20K (per 10 g)",
  "rates.seriesGold750": "Gold 750 / 18K (per 10 g)",
  "rates.seriesGold585": "Gold 585 / 14K (per 10 g)",
  "rates.seriesSilver999": "Silver 999 (per kg)",

  /* Calculator */
  "calc.title": "Metal value calculator",
  "calc.kicker": "Estimate only",
  "calc.subtitle":
    "Work out the metal value of a piece from today's rate. Making charges and taxes are not estimated here — they depend on the piece and are confirmed at the shop.",
  "calc.metal": "Metal",
  "calc.purity": "Purity",
  "calc.weight": "Weight (grams)",
  "calc.weightPlaceholder": "e.g. 8.5",
  "calc.metalValue": "Metal value",
  "calc.estimatedMetalValue": "Estimated metal value",
  "calc.makingCharges": "Making charges",
  "calc.wastage": "Wastage",
  "calc.stoneCharges": "Stone charges",
  "calc.total": "Estimated total",
  "calc.notPublished": "Not published by the showroom",
  "calc.unpublishedNote":
    "The showroom has not published these components yet, so they are left out rather than assumed: {items}.",
  "calc.noRateTitle": "Today's rate is being updated",
  "calc.noRateBody": "Please call or WhatsApp us for the current rate.",
  "calc.estimateNote":
    "Rates shown are indicative. Final price depends on the product, making charges and applicable taxes, confirmed at Tulsi Jewellers.",
  "calc.reset": "Reset",
  "calc.rateUsed": "Rate used",
  "calc.perGram": "Equivalent per gram",
  "calc.invalidWeight": "Enter a weight greater than zero.",

  /* Enquiry form */
  "enquiry.title": "Send an enquiry",
  "enquiry.subtitle":
    "Tell us what you are looking for and the showroom will get back to you. No payment is taken on this website.",
  "enquiry.subject": "Enquiry about",
  "enquiry.consent": "I am happy to be contacted about this enquiry.",
  "enquiry.success": "Thank you — your enquiry has reached the showroom.",
  "enquiry.successNote": "We will reply on the number you gave. If it is urgent, please call or message us.",
  "enquiry.errorGeneric":
    "We could not send your enquiry just now. Please call or WhatsApp the showroom so we do not miss you.",
  "enquiry.rateLimited":
    "Too many enquiries from this device. Please call or WhatsApp the showroom instead.",
  "enquiry.callInstead": "Prefer to talk?",
  "enquiry.orWhatsapp": "or message us on WhatsApp",
  "enquiry.requiredMark": "Required fields are marked.",
  "enquiry.optionalMark": "Everything else is optional.",
  "enquiry.messagePlaceholder": "What would you like to know?",
  "enquiry.schemeAmount": "Monthly saving amount (₹)",
  "enquiry.preferredVisit": "Preferred day / time to visit",

  /* Visit us */
  "visit.title": "Visit Us",
  "visit.kicker": "Come and see the pieces in person",
  "visit.subtitle":
    "The showroom is in Hansapuri, Nagpur. Call or message before you visit and we will keep the items you want to see ready.",
  "visit.mapTitle": "Showroom location",
  "visit.mapNote":
    "Press Load map to see the showroom on the map. Then use Get Directions for turn-by-turn navigation.",
  "visit.loadMap": "Load map",
  "visit.addressTitle": "Address",
  "visit.hoursTitle": "Opening hours",
  "visit.phoneTitle": "Phone",
  "visit.distanceTitle": "Distance from you",
  "visit.distanceBody":
    "You can ask your browser for your location to see an approximate straight-line distance from the showroom. The calculation happens on this page — your coordinates are never sent to us or stored.",
  "visit.findDistance": "Show my distance",
  "visit.distanceResult": "Approximately {km} km away (straight line).",
  "visit.distanceDenied": "Location permission was not granted, so no distance is shown.",
  "visit.distanceUnsupported": "This device does not provide a location.",
  "visit.distanceUnavailable": "The exact showroom coordinates have not been published yet, so the distance cannot be calculated.",
  "visit.beforeYouCome": "Before you come",
  "visit.directionsNote": "The directions link opens Google Maps with Tulsi Jewellers as the destination — no API key and no billing involved.",

  /* Contact */
  "contact.title": "Contact Us",
  "contact.kicker": "Talk to the showroom",
  "contact.subtitle":
    "Call, message on WhatsApp or send an enquiry through the form. Enquiries are answered by the showroom; this website takes no payments.",
  "contact.phonesTitle": "Phone numbers",
  "contact.formTitle": "Send us a message",
  "contact.primaryPending":
    "Both numbers reach the showroom. Call for a quick question, or WhatsApp if you would like to send a photo.",

  /* FAQ */
  "faq.title": "Frequently Asked Questions",
  "faq.kicker": "Straight answers",
  "faq.subtitle": "Answers about the showroom, the collections, delivery, rates and the savings scheme.",
  "faq.stillQuestions": "Still have a question?",
  "faq.stillQuestionsBody": "Call or message the showroom and we will answer it directly.",

  /* Scheme */
  "scheme.kicker": "Save every month",
  "scheme.title": "Gold Saving Scheme",
  "scheme.subtitle":
    "A straightforward monthly savings plan towards the jewellery of your choice. No online payments — join and pay at the showroom.",
  "scheme.howItWorks": "How it works",
  "scheme.step": "Step {index}",
  "scheme.termsTitle": "Scheme terms",
  "scheme.enrolTitle": "Register your interest",
  "scheme.enrolBody":
    "Send an enquiry and the showroom will explain the scheme, the monthly amounts and the terms. There is no online payment on this website.",

  /* Gems */
  "gems.kicker": "Ratna collection",
  "gems.title": "Gems / Ratna",
  "gems.subtitle":
    "Ruby (manik), citrine/topaz (pukhraj), emerald (panna), sapphire (neelam), pearl (moti) and amethyst pieces.",
  "gems.disclaimerTitle": "About the stones",
  "gems.disclaimerBody":
    "Stone origin, treatment and certification details are published only when the showroom supplies verified information. Always ask which stone you are being shown and whether a certificate is provided.",

  /* About */
  "about.title": "About Us",
  "about.kicker": "Tulsi Jewellers, Hansapuri",
  "about.subtitle":
    "A family jewellery showroom in Hansapuri, Nagpur — where we are, what we keep, and how we work at the counter.",
  "about.ownerInput": "Ask at the showroom",
  "about.servicesTitle": "More we can help with",
  "about.servicesSubtitle": "Ask us about these at the counter — we will tell you what is possible.",
  "about.serviceConfirmed": "Available",
  "about.serviceUnconfirmed": "Ask at the counter",
  "about.establishedTitle": "Trading since {year}",
  "about.establishedBody":
    "Tulsi Jewellers has been part of Hansapuri since {year}. The family still works the counter, so the person who answers you is the person who knows the stock.",
  "about.collectionsLine":
    "Six collections: gold jewellery, gold coins, fine gold bullion biscuits, silver jewellery, fancy jewellery and gems.",

  /* Guides */
  "guides.title": "Jewellery Guides",
  "guides.kicker": "Learn before you buy",
  "guides.subtitle":
    "General, factual explanations of gold purity, hallmarking, gemstones, care and buying. These are not statements about our own policies or stock.",
  "guides.readGuide": "Read the guide",
  "guides.minutes": "{count} min read",
  "guides.otherGuides": "Other guides",
  "guides.backToGuides": "Back to all guides",

  /* Policies */
  "policy.kicker": "Policies",
  "policy.contactTitle": "Who to contact about this policy",
  "policy.bindingTitle": "What is binding",
  "policy.bindingBody":
    "The written bill or scheme card issued to you at the showroom is the document that states your actual terms. If anything here and that document disagree, the document you were handed applies — so ask for it to be written down before you pay.",
  "policy.otherPolicies": "Other policies",

  /* Image credits */
  "credits.title": "Image credits",
  "credits.kicker": "Licences and attribution",
  "credits.subtitle":
    "Photographs and short videos on this site are either the showroom's own or come from libraries whose licence allows commercial use. Every stock file is credited here with its licence and source.",
  "credits.body":
    "Design-inspiration images show a style, not an item in stock. Ask the showroom what is available today.",
  "credits.work": "Work",
  "credits.credit": "Credit",
  "credits.license": "Licence",
  "credits.source": "Source",
  "credits.sourcePage": "Source page",
  "credits.empty": "No stock photographs are in use — all imagery is the showroom's own.",

  /* Share */
  "share.title": "Share",
  "share.whatsapp": "Share on WhatsApp",
  "share.native": "Share…",

  /* Festival strip */
  "festival.today": "Today",
  "festival.tomorrow": "Tomorrow",
  "festival.inDays": "{days} days to go",
  "festival.greeting": "Happy {name}",
  "festival.cta": "Enquire on WhatsApp",

  /* Structured / misc */
  "seo.guideSuffix": "Guide",
  "misc.pageNotFound": "Page not found"
} as const;

/* Values are widened to `string` so the Hindi dictionary can translate them. */
export type Dictionary = { [K in keyof typeof en]: string };
export type TranslationKey = keyof Dictionary;
