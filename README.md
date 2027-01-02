# Werksform OS

The shop program for Werksform by JZD Inc. (it was called Shop Manager until
2.10). Windows, one installer, separate from the diagnostic software.
Customers, their vehicles, work orders, invoices, and a labor catalog that knows
what the car in the bay actually is.

**[Download the installer](https://github.com/zack097-btc/jzd-shop/releases/latest)**
— run it, no administrator rights needed. It is not code-signed yet, so the
first run shows *Windows protected your PC*: click **More info ▸ Run anyway**.

Your shop book is a real file on your own machine. No account, no internet, no
subscription. Settings ▸ **Where is my data?** shows the folder.

> The old browser version at `zack097-btc.github.io/jzd-shop` is retired. It
> kept everything in browser storage, which is separate for every address it
> was opened from — two hours of catalog work went into a copy nobody was
> reading back. That is the whole reason this is a program now.

## What it does

- **VIN in, vehicle out** — type, paste or scan a VIN and the vehicle
  identifies itself through the free NHTSA vPIC service: year, make, model,
  series, engine, cylinders, displacement, fuel, drive type, GVWR class. The
  decode is kept, so the second time that car comes in it costs nothing and
  works offline. No VIN, or NHTSA down? Type the year/make/model and carry on —
  nothing here needs the internet.
- **A labor catalog that matches the car** — 245 curated jobs across Market
  Menu, General Labor, Truck & Fleet and BMW M3. Open **+ Add job** on a work
  order and the list is already sorted by how well each job fits *this*
  vehicle: an E46 gets S54 jobs and never E9x ones, a 3/4-ton diesel 4WD gets
  the heavy-duty rows and not the half-ton ones, and the everyday tire and oil
  work stays reachable on every vehicle.
- **Search the way a service writer talks** — *LOF*, *plugs*, *serp belt*,
  *cab filter*, *thrust arm*, *R&R*, or a Service ID straight off the sheet.
- **Pricing that does not embarrass you** — hourly jobs bill hours × your shop
  rate. Menu jobs (tire mounting, alignments, LOF packages, BMW oil services)
  bill their menu price and are **never** multiplied by the door rate. Change
  your rate and open estimates follow it; invoices you have already issued do
  not move.
- **Every number says where it came from** — each labor line carries a badge:
  `SHOP SEED`, `SHOP OVERRIDE`, `MANUAL`, `NHTSA VEHICLE ID`. Jobs whose time
  depends on the exact vehicle are flagged **VERIFY** and gathered into a
  warning above the total, so nobody quotes a big job off a catalog time
  without checking it first.
- **Overrides, on the record** — any catalog time or menu price can be
  overridden, but not anonymously: it asks who and why (and a manager PIN if
  you set one) and keeps the history in Settings. The catalog row itself is
  never edited, so you can always see what it started as and undo back to it.
- **Estimate → approval → repair order → invoice → paid** — the whole ticket,
  in one screen. Statuses are Estimate, Awaiting Approval, Approved, In
  Progress, Waiting on Parts, Completed, Invoiced, Paid / Closed, Declined and
  Cancelled, and every change is dated and kept.
- **Parts with cost and price, not just price** — enter what a part cost you
  and the default markup suggests a selling price you can type straight over.
  Both numbers are kept, because the difference is your margin. Cost, markup
  and vendor never appear on a customer document.
- **Sublet, shop fees and discounts** — set fees up once in Settings (flat or a
  percentage of labor, parts, or both, taxable or not) and drop them onto a
  ticket. Nothing is ever added to a ticket by itself.
- **Tax you configure** — labor, parts and fees are each taxable or not
  according to what your accountant told you, with a per-line override. This
  program does arithmetic, not law.
- **Customer authorization that protects you** — record who approved what, how
  (in person, phone, text, email) and for how much. Add work after that and the
  ticket says **ADDITIONAL AUTHORIZATION REQUIRED** the moment the total passes
  what they agreed to, rather than assuming the answer is still yes.
- **Payments** — cash, card, check, bank transfer or other, partial or in full,
  with the balance always on screen. No card numbers are stored, ever, and
  there is no processor and no monthly fee.
- **Three documents** — a customer estimate with a signature line, a shop-copy
  repair order carrying the internal notes and verification warnings and no
  line pricing, and a customer invoice. All print on US Letter and save as PDF
  through Windows, with no subscription and no internet.
- **Vehicle check-in** — mileage, fuel, keys and key tag, where the car is
  parked, what the customer reported, and a **pre-existing damage record**:
  area, damage type, severity and note, stamped with who wrote it and when,
  before anybody touches the vehicle. Prints as a condition report with
  signature lines.
- **A real multipoint inspection** — 129 checks across 18 groups, and it stores
  the *number*, not just a colour: tread in 32nds per wheel, pad thickness
  inner and outer per corner, rotor thickness against its minimum spec, brake
  fluid moisture percentage, coolant freeze point, battery volts and measured
  against rated CCA, oil life. Tyres and brakes are entered as a matrix, so four
  wheels is four rows rather than four screens. Standard answers are picked,
  not typed: tread and pad presets, fluid level and condition dropdowns, leak,
  light, belt, hose, suspension and exhaust findings from lists, with
  **Other / Custom** for anything a list cannot say. **Mark group Good** covers
  condition items in one tap and never touches a measured item; the screen
  always shows how many items are still **UNINSPECTED**, and completing with
  items skipped asks first. G / M / A / U / X set a status from the keyboard
  and move to the next item.
- **Measurements that suggest, never decide** — set your own thresholds in
  Settings and a reading proposes a condition on an untouched item. The
  technician is standing at the car and can always overrule it.
- **Findings become work** — an inspection finding turns into a recommendation,
  and a recommendation turns into a line on the estimate through the same
  catalog and the same pricing engine as everything else.
- **Declined work never disappears** — what a customer said no to is kept
  against the *vehicle* with the date, the mileage and the amount, and it
  surfaces automatically on their next visit under **PREVIOUSLY DECLINED**.
- **Jobs and parts have their own states** — a job can be Waiting Parts while
  the ticket is In Progress; a part is Needed, Ordered, Backordered, Received or
  Installed, and anything not yet in the building raises **WAITING ON PARTS**
  naming the parts.
- **A shop board** — every open ticket by what is stopping it, with technician,
  inspection state, jobs done out of total, missing parts and balance. Search
  across customer, VIN (full or partial), plate, RO or invoice number.
- **A shop-floor view** — the same ticket with the money taken out, for a
  screen in the bay. It is a view, not a login: it hides prices as a
  convenience and does not pretend to be security.
- **A customer inspection report** — what needs attention now, what to keep an
  eye on, and everything checked and sound, with the measurements. Statuses
  print with words as well as colour so a grayscale copy still reads.
- **A Data Provider Hub that never blurs its sources** — every piece of
  technical data says where it came from, when, for which vehicle, and how
  specifically it applies. Screens read one normalized shape; providers are
  adapters behind it.
  - **Free and live now:** NHTSA vPIC, NHTSA recalls (shown as *potentially
    applicable* year/make/model matches — never as open on a VIN), NHTSA
    consumer complaints (informational, never a diagnosis), NHTSA crash ratings,
    and NHTSA's public Manufacturer Communications and defect-investigation flat
    files, downloaded and indexed on this computer. **Check for updates** asks
    NHTSA for its ETag and Last-Modified without downloading; **Update NHTSA
    data** downloads only the files that changed, checks each is a whole ZIP in
    NHTSA's published layout, builds a new index beside the old one, flushes it
    to disk and swaps it in — a failed update keeps the last good index and is
    recorded as the last failure.
  - **Sandbox, live:** MOTOR DaaS. Requests are signed by the desktop shell with
    MOTOR's documented Shared scheme (HMAC-SHA256 from the RustCrypto crates),
    and every result is watermarked SANDBOX and can never reach a customer
    document. Production needs a MOTOR licence.
  - **Licensed APIs, ready for credentials:** DataOne (address and credentials
    from its welcome letter), TecAlliance TecRMI (from its published REST
    Swagger) and Autodata (API key, per its published samples).
  - **Settings → Data Providers** opens with a capability matrix: what each
    source can do today, what is waiting on credentials, and what is not
    offered.
  - **Portals, opened in the shop's own browser:** ALLDATA, ProDemand,
    Direct-Hit, MOTOR TruTech and FleetCross, PartsTech, BMW / MINI /
    Rolls-Royce TechInfo, Toyota/Lexus TIS, Nissan/Infiniti and the other major
    OEM sites, with the VIN and vehicle details ready to copy. Nothing is
    scraped and no portal login is automated.
  - **Credentials live in Windows Credential Manager.** The page can store one
    and ask whether it exists, never read it back; the desktop shell fills keys
    into requests itself and only for that provider's own hosts. The book and
    every backup hold configuration, never secrets.
- **The shop floor, live** — one board with every car in the building in the
  column it is actually in: checked in, diagnosis, awaiting approval, waiting on
  parts, ready to work, in progress, quality control, ready for pickup. Each card
  says who has it, which bay, how many sold hours, how many jobs are done,
  whether the parts are here, and anything holding it up.
- **Bays, dispatch and a queue for each technician** — a bay knows which car is
  in it and asks before a second one goes in. Dispatch shows who is on the clock,
  who has work ready and who is waiting; each technician gets NOW / NEXT /
  WAITING / COMPLETED with the parts readiness on every job.
- **Clock time that never touches sold time** — START, PAUSE, RESUME and
  COMPLETE record real time sessions. Sold hours stay exactly as the ticket
  says. Efficiency is sold hours completed divided by the clock hours on those
  same jobs, and a timer left running is called out rather than quietly counted.
- **Quality control and road tests** — a finished job can go to a checklist
  QC; a failure names the item and sends the job back to work with its history
  intact. Pre- and post-repair road tests and wheel torque (spec entered by
  hand, or SPEC UNKNOWN / VERIFY — never guessed) are kept with the job.
- **Diagnosis as a record, not a code** — concern, verification, observations,
  tests, measurements with their spec and where it came from, trouble codes as
  the scan tool reported them, root cause, recommended repair, verification.
  A code on its own never becomes a diagnosis.
- **Comebacks and the vehicle's technical history** — link a return visit to
  the earlier job and part without changing that RO or deciding whose fault it
  was. The vehicle page shows installed parts, a searchable timeline, repeated
  concerns with their mileages, and maintenance status from the shop's own
  intervals — UNKNOWN when there is no record, never assumed.
- **Parts you actually have** — a catalog with stock, bins, units and reorder
  levels, or non-stock items for a one-off special order. **On hand** is the
  shelf, **committed** is what live tickets have claimed, **available** is the
  difference, and stock only physically moves when a part is received, fitted,
  returned or counted — each leaving a movement behind that says why.
- **Vendors and purchase orders** — order a part straight from the ticket and it
  joins that vendor's open PO rather than starting another one. Receive all of
  it, or part of it at a price that differs from the quote; the remainder stays
  backordered and the ticket keeps saying **WAITING ON PARTS** until it arrives,
  then says **PARTS READY**.
- **Markup that matches how a shop prices** — a tier table by cost, because a
  $6 clip and a $600 compressor cannot carry the same percentage. Every price
  says where it came from: catalog, part markup, tier, or typed by hand.
- **Cores, and both kinds of return** — a core charge is tracked apart from the
  part cost, through due, removed, returned and credited, with the credit
  expected and the credit actually received. A part can go back to your shelf or
  back to the supplier, and each leaves its own record.
- **Cost history** — what a part has cost you over time, so a 30% rise is
  something you notice rather than absorb.
- **A schedule, and a front office** — book a customer and a vehicle onto a day
  and a time with the work they asked for, in day or week view, with the hours
  already booked shown against what the shop can actually do. **Arrive / check
  in** hands the appointment straight to the existing check-in with the
  customer, vehicle, concern, technician and requested work already filled in —
  there is no second check-in screen.
- **Customers who only exist once** — a customer who rings back is flagged as a
  probable duplicate by phone, email or name before a second record is made,
  and a VIN already in the book is caught before a car gets two histories.
  Nothing is ever merged automatically.
- **Work they said no to, offered again** — booking a known vehicle puts its
  previously declined work on screen with the date, the mileage and the amount,
  ready to add to the appointment. Nobody has to remember to go looking.
- **Businesses and fleets** — a company name and a contact, as many vehicles as
  they like, and a unit number on each one.
- **One search box** — name, business, phone however it is punctuated, email,
  full or partial VIN, plate, unit number, RO or invoice number.
- **Photographs, where they belong** — on a damage entry, on an inspection
  finding, on a vehicle. Each one is marked either for the customer or internal
  to the shop, takes a caption, and appears on the customer's report only when
  you say so. Tyres and brakes have a camera button on the row itself, because
  that is where the photographs actually get taken.
- **Backup** — Export/Import one file that carries the whole book **and every
  photograph**, so a restore comes back complete. Plus **Restore from
  backup…**: the app keeps the last 60 copies of your book automatically, one
  taken before every single change.

## New in 2.13.1

- **A finished invoice cannot be changed from another computer.** A late save from
  an old copy of the ticket is refused, and what it wanted to change is written in
  the ticket history.
- **Deleting sticks** with two computers connected, and a computer that works
  offline no longer repeats invoice, RO or correction numbers.
- **Disk and backup trouble is said on every screen.** A failed write recovers by
  itself once the disk answers. Incomplete backups never push out good ones.
- **The second copy follows the day** — again about an hour after something
  changes, keeping the last copy of each past day.
- **Money** — deliveries in parts, vendor credits, bills paid before the parts
  come, percent discounts beside an untaxed fee, messages after a correction, and
  giving back part of a deposit.
- **Daily use** — typed work is never dropped without a question, the red button
  names a missing price, codes can be changed or removed, a paid car stays in view
  until it is delivered, and small spelling slips still find the customer.
- **Guides** understand Mercedes and Porsche models, and name a recall before a
  quote. Scan files from WERKSFORM TS 0.13 are read.
- Data Providers shows one button per source, with the rest behind More.

## New in 2.13

- **Guides** — the shop's repair guides inside the program. Type a car, a code or
  a symptom; on a ticket, guides that match its codes and complaint show up by
  themselves. They are loaded from a file (Guides, Add guides file) and are never
  part of this repository.
- **Bring in tickets from a backup** — pick tickets from another computer's
  backup and add them here with their inspection, readings and photographs. A
  single ticket can be saved to a file the same way. Duplicate cars can be merged.
- **Signatures** on the screen for approvals, check-in and pickup. They stop
  counting when the lines or the total change. An approval by phone keeps who
  took it, who gave it and the number called.
- **Finished invoices are locked.** A mistake is put right with a correction that
  has its own number; the invoice stays as printed. A returned part comes off an
  open ticket's total.
- **Money** — named labor rates, tax certificates, standing discounts and terms,
  statements, expenses, money in and out, closing the day, and files for
  QuickBooks Online (never tried against a live account).
- **The floor** — a time clock (off until switched on), loaner cars, oil stickers
  and key, part and bin tags that scan back to their ticket or part, and how long
  a finished car has been waiting. Scan files can be dropped onto a ticket.
- **Calmer screens** — one next step on each ticket, sections that fold when they
  do not matter yet, grouped Settings with a search box, and the program's own
  questions instead of browser pop-ups.
- **Update every computer.** One still on 2.12 keeps the new data, but does not
  know about exemptions, returns or corrections and can show or bill a wrong total.
- A brand-new book starts at $125 an hour, 9.0% and labor taxed. Books that exist
  keep their own figures.

## New in 2.12.3

- **An open inspection takes the mileage and VIN from the ticket** when they are
  found out after it was started. A completed one is left as it was signed.
- **A second press on the X** brings the waiting question to the front.

## New in 2.12.2

- **Read a scan file** — the diagnosis on a ticket reads the file WERKSFORM TS
  saves for each scan: every code with its module, and which modules gave no
  answer. The same scan twice adds nothing.
- **Record and add another** — readings and codes one after the other, without
  opening the form again.
- **Start an inspection without a phone or email** when the car is already in the
  bay. The ticket and the inspection say it is missing until it is added.
- **Its own taskbar icon** — OS here and TS on the scan tool, in the same style.

## New in 2.12.1

- **Big shop books** — with thousands of tickets, Parts, Customers, Vehicles and
  the board open far faster. Long lists show 200 rows and a Show more button;
  search still looks at everything.
- **Keeps your place** — scroll, open folds and the keyboard stay where they were
  when a screen is drawn again or you come back from a record.
- **Double-clicks** — a second press no longer hits whatever came up underneath.
- **The day** — whole working days run through the screens, and what they turned
  up fixed: appointment hours and prices, a booked estimate keeping its ticket,
  check-in saved at once, final payments filled in, parts tied to their job.

## New in 2.12

- **The look** — the Werksform black rail, logo and red on every screen and
  printout, with Light, Dark or Match Windows under Settings.
- **Builds** — long projects made of stages, each with its own ticket, dates and
  budget, so you can bill as you go. A build log with photographs, questions
  waiting on the customer, what is holding the build up, and an update to print
  or send. The update never shows a budget, a cost or a shop note.
- **Car sheets** — wheel and tire specification, modifications and dated setup
  sheets (alignment, pressures, corner weights) on each car, before and after,
  and tire quotes with choices side by side.
- **Follow-ups** — one list of who to call and why: old estimates, declined
  work, service coming due, money owed, cars just picked up. Every call is
  written down and the list goes quiet for the time you choose. A 12-month plan
  for each car, with prices you set, ready to print or book.
- **Scorecard** — hours sold, effective labor rate, average ticket, parts margin
  and more against targets you type, and the profit on each ticket.
- **Tools and equipment** — who has what, calibration and inspection dates, and
  a list for insurance.
- **Packages** — a whole job with its labor and parts added in one click, at the
  sum of its lines or at one fixed price.
- **Parts** — count the shelf, scan a part, share freight over what a delivery
  cost, see late orders, slow stock and suggested reorder levels.

## New in 2.11

- **The ticket** — a heading that stays put with the total, Save and Close;
  Ctrl+S; jump links; type-to-search customer and vehicle; duplicate, move and
  undo a line. Closing asks Save / Discard / Keep editing, and typing that was
  open when the app closed or crashed is offered back next time.
- **Optional work** — offer extra work with its own price beside the estimate.
  It is not in the total until the customer says yes.
- **Money** — a deposit no longer turns an estimate into an invoice. Refunds
  and removed payments keep their reason, cash works out the change, and the
  Washington tire fee is offered on tire lines and never added silently.
- **Estimates and authorization** — printouts in the Werksform style with page
  numbers and receipts; the estimate can carry the customer choices from RCW
  46.71.025 (Settings switches it off); going more than 10% over what was
  approved is flagged. **Send…** opens a text or email with the wording ready.
- **Dashboard and Reports** — what needs attention today; sales, sales tax,
  money owed with its age, payments, estimates won and lost, and work done, each
  with CSV and Print.
- **Customers and schedule** — archive, merge (with undo), change a car's owner,
  a month view, click a slot to book it, a warning when a day is too full.
- **Find anything** — Ctrl+K or `/` from anywhere; `?` lists the keys.
- **The floor** — pick from lists instead of typing into boxes, promised times,
  corrections to a clock left running, and a **To order** list that will not let
  an unchecked fitment go by quietly.
- **Keeping the book safe** — a failed save shows a bar and retries by itself;
  closing the window waits for the save; an optional daily second copy to a
  folder you pick; a preview and a safety copy before any restore.

## Maintenance: the manufacturer's, or nothing

Each vehicle has **MAINTENANCE — OEM schedule** and, separately, the shop's own
**Maintenance — SHOP RECOMMENDATION**. The two are never mixed.

- An OEM schedule comes only from, in order: **MOTOR** (production, licensed),
  **DataOne** OEM Service Schedules, **TecRMI**, **Autodata**, or an item a
  person **verified by hand** against the manufacturer's own document (the
  document and who verified it are required). Otherwise the screen says
  **OEM MAINTENANCE SCHEDULE UNAVAILABLE** and **NO VERIFIED INTERVAL — DO NOT
  GUESS**, and lists why each source was not used.
- MOTOR's sandbox proves the field mapping (**MOTOR SANDBOX DTO TEST**) and is
  never stored, calculated against a customer's vehicle, or put on a ticket.
- Every schedule keeps its provider, environment, VIN, resolved vehicle, the
  provider's vehicle, operation and schedule ids, the OEM wording, the
  intervals, normal or severe, when it was retrieved and the data version. A
  licensed schedule is kept in the book only when the provider's settings record
  that the contract allows keeping its content; otherwise it is fetched for the
  session.
- Statuses: **OVERDUE, DUE NOW, DUE SOON, NOT YET DUE, COMPLETED, UNKNOWN, NO
  VERIFIED SCHEDULE**. Mileage, time, whichever-first, first-then-repeat,
  maintenance minder, condition-based and "manufacturer does not specify" are
  each handled as stated. A service is never assumed: past a scheduled point
  with no record the status is UNKNOWN — **DUE BY SCHEDULE + LAST SERVICE
  UNKNOWN — SERVICE HISTORY REQUIRED**. **MARK PREVIOUSLY COMPLETED** records
  mileage, date and where the record came from.
- The usage profile starts **Unknown** (then normal and severe items are both
  shown, marked) and the screen says how many operations a profile changes.
- The inspection shows a quiet **OEM MAINTENANCE DUE** chip and never marks an
  inspection item because of it. **ADD TO ESTIMATE** carries the operation, its
  source, the reason and when it is due onto an estimate — not authorized, and
  with no labor time claimed from the schedule's provider.

## Shop Sync: the office desktop and the laptop

One computer in the shop hosts the **Shop Hub**; the others connect to it over
the shop's own network. No cloud, no subscription, no shared folder.

- **Settings → Shop Sync → THIS COMPUTER HOSTS THE SHOP** takes a backup of the
  book and every photo, loads the book into the hub's database, proves it reads
  back identical field by field, copies each photo with its SHA-256 checked,
  takes a verified hub backup, and only then switches over. The original book
  file is kept.
- **PAIR DEVICE** on the host shows a one-time code (valid 10 minutes, once).
  **CONNECT TO EXISTING SHOP HUB** on the laptop finds the hub (or takes its
  address) and the code; both screens then show the same six verification
  digits and the host approves. The laptop keeps a device credential in
  Windows Credential Manager. **REVOKE DEVICE** disconnects it at once.
- The hub listens on **TCP 47811** (and answers discovery on **UDP 47812**) and
  accepts only private-network addresses. Every message after pairing is
  authenticated and encrypted (P-256 pairing, HMAC-SHA-256 session keys,
  ChaCha20-Poly1305). **ALLOW ON PRIVATE NETWORKS** adds two Windows Firewall
  rules for this program's executable only, on those two ports, local subnet,
  Private profile — Windows asks for permission. Do not forward these ports to
  the Internet.
- Changes are field by field: two people changing different fields both keep
  their change; the same field changed on two computers asks
  (**LF TIRE TREAD DEPTH CHANGED ON ANOTHER DEVICE — USE 4/32 / USE 5/32**) and
  the choice is recorded in the activity history. Ticket, RO, invoice and PO
  numbers come from blocks the hub hands out, so they never collide.
- The indicator says **SAVING…**, **SYNCED** (only after the hub acknowledged
  it), **OFFLINE — N CHANGES WAITING TO SYNC**, **SHOP HUB OFFLINE** or **SYNC
  ERROR**. Work done offline is kept on that computer and sent when the hub is
  back. Photos upload in resumable pieces, checked by SHA-256: **PHOTO
  UPLOADING → PHOTO SYNCED**.
- The host keeps running in the notification area when its window is closed
  (Quit there stops it), can start with Windows, backs the hub up daily (14
  kept) and on **BACK UP NOW**, and verifies every backup by rebuilding it.
- Provider credentials stay in each computer's Credential Manager; they are not
  in the hub.

## The shop phone

An iPhone (or any phone) on the shop Wi-Fi opens the app straight from the
office desktop - no App Store, nothing to install, no cloud.

- On the desktop, **Settings → Shop Sync** shows a **Connect a phone** card
  with the address and a QR code. Point the phone's camera at it, press **PAIR
  DEVICE**, type the code on the phone and approve it when the digits match.
  Then Safari → Share → **Add to Home Screen**.
- The phone opens on a list of the open tickets with big buttons: the
  **inspection** (one card per wheel, one item at a time), **photos** (the
  camera opens in one tap; the photo is shrunk on the phone so it sends
  quickly), **scan VIN**, and the ticket.
- Everything the phone does reaches the laptop and the desktop in about a
  second, and the other way round. The laptop shows **OPEN ON: Shop iPhone** on
  the inspection being worked. The same field changed on the phone and the
  laptop asks which to keep.
- Out of Wi-Fi range, the phone keeps working; its changes and photos go up
  when it is back, without undoing anything done elsewhere meanwhile.
- How it works: the hub keeps a "seat" for each paired phone - the same sync
  engine a laptop runs - and the phone is its screen, over a paired, encrypted
  connection (P-256, HMAC-SHA-256, ChaCha20-Poly1305 from the MIT-licensed
  noble libraries, because Safari has no browser crypto on a plain-Wi-Fi
  address). **REVOKE DEVICE** shuts a phone out at once.

## Scanning a VIN

**📷 Scan** next to the VIN on the vehicle form (and **SCAN VIN** on the phone)
reads a VIN from a photo, and never fills one in without a person looking at
it:

1. **The barcode first** (zxing-cpp): the door-jamb label's Code 39, or Code
   128, Data Matrix, QR or PDF417. A barcode read is exact.
2. Only if there is no barcode, **the printed characters** (Tesseract, limited
   to the characters a VIN can contain), on several cleaned-up versions of the
   photo and then close-ups of the VIN's own line.
3. Every read must be 17 characters, look like a VIN (model-year character,
   serial number ending in digits) and pass the **check digit**. I, O and Q
   are never in a VIN, so they are read as 1 and 0 and it says so. A read that
   does not check is **never guessed at**: only where several reads disagree
   is the combination that checks offered, with those characters highlighted.
4. **NHTSA** decodes it, so the year, make and model are on screen before
   **USE THIS VIN**. A scan that differs from the VIN on record asks first; a
   VIN already in the book finds that vehicle instead of adding a second one.

The readers are part of the program (`vendor/`, see `vendor/LICENSES.md`), so
scanning works with no internet. 2.9.0 also corrects the check-digit
calculation, which gave the wrong value for letters J–Z and so warned about
good VINs.

## Parts that come with each job

222 of the 245 catalog jobs carry the parts they usually need (the rest are
diagnosis, tests and labor-only services). Adding a job to a ticket adds those
parts with **no price and no part number**, tied to the job:

- each line says **PRICE NEEDED** and **SHOP SEED — VERIFY FITMENT**; the
  ticket says **N PARTS NOT PRICED YET** and its total leaves them out;
- the customer's estimate prints **price to follow** for them, never $0.00;
- a ticket is not invoiced, printed as an invoice, paid or closed while a part
  has no price - enter the price when you order it (0 if it is free) and
  remove the ones you did not use;
- oil-change packages list their oil and filter as **INCLUDED**, off the shelf;
- removing a job offers to remove its parts that are not priced or ordered;
- **Services → Parts** on any job edits that job's list for this shop (Reset
  goes back to the seed). The lists are generated by `seed_job_parts.py`.

## The catalog is your catalog

The 245 jobs are **this shop's own curated seed data**. They are not Mitchell,
ALLDATA, MOTOR, or an OEM labor guide, and nothing in the program will ever
label them as one. Treat a flagged job as a starting point and check it against
an approved labor guide for the exact VIN before you quote it.

The code has a provider boundary ready for a licensed guide — MOTOR Data as a
Service / TruSpeed Repair first, with adapter seams for Mitchell ProDemand and
ALLDATA. None is connected, none is required, and the app is complete without
one. When a subscription exists, its credentials go in this machine's settings
— never in this repository — and its exact times take priority over the
catalog.

To load a new catalog export:

```bash
python seed_from_csv.py shop_manager_labor_catalog.csv
```

It refuses rather than guesses: a missing column, a duplicate Service ID or a
row that cannot be priced stops the run and names the row. Service ID is the
stable key.

## How your data is kept

The thing that went wrong before cannot happen the same way twice:

- Every write copies the current book into `backups/` first, writes to a temp
  file, flushes it to the physical disk, renames it over the real one, then
  **reads it back and compares**. A write that did not land is an error, never
  a success.
- A book that exists but cannot be read is an **emergency, not an empty shop**:
  saving stops, the screen says so, and restore is offered. It is never written
  over.
- The save indicator never lies. It says **NOT SAVING** when saving is blocked
  and **SAVE FAILED** when a write did not land.

## Working on it

```bash
python build.py        # stage into desktop/dist; refuses on version drift
node testsave.cjs      # persistence suite
node testvin.cjs       # VIN, matching, pricing, overrides, provenance
node testflow.cjs      # estimate to paid invoice, and old books still opening
node testshop.cjs      # check-in, inspection, recommendations, parts, history
node testphoto.cjs     # photographs, visibility, and a real backup round trip
node testfront.cjs     # customers, duplicates, appointments, arrival, search
node testparts.cjs     # stock, vendors, purchase orders, receiving, cores
node testfloor.cjs     # bays, job clock, efficiency, QC, diagnosis, comebacks, maintenance
node testdata.cjs      # provider hub: NHTSA, datasets, routing, provenance, sandbox, secrets
node testmpi.cjs       # fast inspection entry: dropdowns, presets, Mark Good, completion, a v2.8.1 book
node testmaint.cjs     # OEM maintenance: provenance, no-guess, mileage/time, severe/normal, history
node testsync.cjs      # Shop Sync: two real processes, the real page, pairing to host restart
node testphone.cjs     # the shop phone: an emulated iPhone, the desktop and the laptop, live both ways
node testvinscan.cjs   # the VIN scanner on generated photos: barcode, text, plate, QR, no VIN
node testjobparts.cjs  # parts that come with each job: unpriced lines, never invoiced at $0
cd desktop/shophub && cargo test      # sync engine, hub, crypto, and three computers over real sockets
node test211ticket.cjs # 2.11: the ticket sheet, drafts, payments, options, approvals
node test211docs.cjs   # 2.11: printed documents, receipts, sending
node test211money.cjs  # 2.11: dashboard, reports, work order list, against hand-worked totals
node test211front.cjs  # 2.11: archive, merge, booking, search, settings
node test211floor.cjs  # 2.11: board, stock (random runs), promised times, phone job controls
node test211sync.cjs   # 2.11: failed saves, closing, backups, restore, hostile ids
node test211seams.cjs  # 2.11: where those meet, and two computers changing the same thing
node test212theme.cjs  # 2.12: the look, light and dark, the menu
node test212builds.cjs # 2.12: builds, stages, budget, what the customer is told
node test212carsheet.cjs  # 2.12: car sheets, setups, tire quotes
node test212followups.cjs # 2.12: who to call and why, the 12-month plan
node test212scorecard.cjs # 2.12: targets and profit, against hand-worked figures
node test212tools.cjs     # 2.12: tools, who has them, when their care is due
node test212packages.cjs  # 2.12: packages, counts, freight, reorder
node test212review.cjs    # 2.12: what the final review found
node test213day.cjs       # 2.12.1: whole working days through the screens
node test213scan.cjs      # 2.12.2: scan files and readings on the diagnosis
node test213guides.cjs    # 2.13: repair guides, matching, use on a ticket
node test213records.cjs   # 2.13: tickets from a backup, merging cars, mixed versions
node test2131data.cjs     # 2.13.1: computers apart, a failing disk, incomplete backups (two real programs: set SHOPHUB_SIM)
node test213docs.cjs      # 2.13: signatures, corrections, returns, warranty
node test213money.cjs     # 2.13: accounts, statements, expenses, closing, QuickBooks
node test213join.cjs      # 2.13: corrections in every money screen
node test213floor.cjs     # 2.13: time clock, loaners, labels, scan drop
node test213audit.cjs     # 2.13: what the walk through every screen found
node test2131extra.cjs    # 2.13.1: copies through the day, Mercedes and Porsche guides, scan files in six digits
node test2131day.cjs      # 2.13.1: a working day without the snags
node walk213.cjs <folder> # pictures of every screen on a made-up book
node desktop/testwindow.cjs <exe>  # build machine only: the X closes the real program
node test213smooth.cjs    # 2.12.1: places, folds and focus kept; no jumps
node testmotorlive.cjs # LIVE MOTOR sandbox through the page (needs MOTOR_SANDBOX_PUBLIC/PRIVATE)
cd desktop/src-tauri && cargo test    # the storage layer and the provider hub's native side
cargo test motor_sandbox_live -- --ignored --nocapture   # LIVE MOTOR sandbox through the shell
```

`index.html` is the whole app in one file and is the source; `build.py` stages
it into the desktop shell and refuses to run unless `index.html`,
`tauri.conf.json` and `Cargo.toml` agree on the version. The browser suites
stub the network. The one live check is MOTOR's public sandbox: CI reads the
keys MOTOR publishes for developers from motor.com/daas-sandbox at run time.
They are never stored in this repository (`*.env` is ignored) or in a shop book.

Once an invoice is finalized it carries its own copy of the labor rate and the
tax rules it was billed under, so changing either afterwards cannot move a
document a customer already has. Numbers, once issued, are never reused.

A completed inspection keeps its own copy of the template it was filled in
against, so adding a check next month does not leave a hole in every inspection
already handed to a customer.

Photographs are files in the app's own `attachments/` folder, never bytes in
the book: a book carrying its own photographs would be rewritten whole on every
keystroke and copied into sixty backups. The book keeps a small record and a
thumbnail; a backup is the one place the two travel together.

Parts carry two numbers that must never be confused: what they cost you and
what they sold for. The first never appears on anything a customer sees, and
changing either today cannot reach backwards into an invoice already issued.

Sold hours and clock hours are two numbers that must never be confused either:
what the customer was charged for, and what the job actually took. Timers write
only time sessions; nothing on the floor can change a labor line's hours or an
invoice.

External data is supplemental. With the internet off, NHTSA down, or every
provider disabled, customers, vehicles, inspections, repair orders, the SHOP SEED
labor catalog, parts and the floor all keep working from this computer.

Tag a version (`git tag v2.9.1 && git push origin v2.9.1`) and CI runs every
suite and the live MOTOR sandbox check, then builds and publishes the installer.
