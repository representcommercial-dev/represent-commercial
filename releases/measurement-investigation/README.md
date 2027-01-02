# Preview-only campaign measurement investigation

Baseline: `8ee54f6d46c04755ce24171d429b2fc4747aaeb3`.

This branch adds a synthetic browser-state experiment, not a production measurement fix. Do not merge or deploy to production. No website page, form, tracking script, conversion, calendar, crawler rule or discovery inventory changes. PR #64 remains independently held.

Open `/releases/measurement-investigation/` on this branch's Cloudflare Pages preview and choose **Run comparison**. The page runs only on the existing Pages preview hostname or loopback, uses `noindex,nofollow,noarchive`, loads no external resources and has a restrictive CSP disabling network connections and form actions. Its form-free `srcdoc` frame contains a synthetic focus button. It does not load a vendor SDK or emit analytics events.

The comparison records hidden/visible layout, parent and child document focus, document visibility, visibility-change events and the absence of forms. It deliberately distinguishes browser observations from Google Analytics behaviour. The visible frame is a control, not a proposed production design. Do not add an invisible click target, steal visitor focus or insert tracking into the parent form document as a supposed fix.

Existing campaign source at this baseline creates hidden form-free frames and passes initialisation, accepted-enquiry and QA-stop messages. It has no explicit parent engagement-duration forwarding. A browser-state test alone cannot establish the cause of historical GA4 durations or validate Google's SDK collection. Private reporting exports and analysis remain outside this repository.

Primary references:

- [Google Analytics user engagement](https://support.google.com/analytics/answer/11109416?hl=en)
- [Mozilla Page Visibility API documentation](https://developer.mozilla.org/en-US/docs/Web/API/Page_Visibility_API)

Review current source and run the existing publishing/regression checks before review. Browser-test this preview with external requests blocked, confirm four scenarios complete, check narrow-screen table scrolling and keyboard focus, and compare production deployment/PR #64 before and after. No live enquiry, appointment, private endpoint or vendor event is needed.
