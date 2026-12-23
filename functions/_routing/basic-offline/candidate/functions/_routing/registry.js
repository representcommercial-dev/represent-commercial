// Current-main form contracts. Hidden transport values omitted; no browser delivery key required.
export const registry = {
  "/2027-cgt-changes-commercial-property#guide-form": {
    "source": "/2027-cgt-changes-commercial-property#guide-form",
    "page": "/2027-cgt-changes-commercial-property",
    "form": "guide-form",
    "stream": "2027-cgt-changes-commercial-property",
    "family": "guide",
    "route": "review",
    "controls": [
      {
        "type": "checkbox",
        "name": "botcheck"
      },
      {
        "name": "first_name",
        "maxlength": "100",
        "required": null
      },
      {
        "name": "last_name",
        "maxlength": "100"
      },
      {
        "name": "email",
        "type": "email",
        "maxlength": "320",
        "required": null
      },
      {
        "name": "phone",
        "type": "tel",
        "maxlength": "40"
      },
      {
        "name": "message",
        "maxlength": "5000"
      }
    ],
    "fields": [
      "access_key",
      "botcheck",
      "cta_clicked",
      "email",
      "enquiry_service",
      "first_name",
      "form_stream",
      "from_name",
      "gclid",
      "landing_page",
      "last_name",
      "message",
      "phone",
      "redirect",
      "referrer",
      "service_line",
      "subject",
      "utm_adgroup",
      "utm_campaign",
      "utm_content",
      "utm_medium",
      "utm_source",
      "utm_term",
      "website_submission_id"
    ],
    "legacyCRM": true,
    "action": "https://api.web3forms.com/submit",
    "event": "guide_enquiry_accepted"
  },
  "/acquisition-yield#lead-form": {
    "source": "/acquisition-yield#lead-form",
    "page": "/acquisition-yield",
    "form": "lead-form",
    "stream": "enquiries",
    "family": "calculator",
    "route": "review",
    "controls": [
      {
        "name": "first_name"
      },
      {
        "name": "email",
        "type": "email",
        "required": null
      },
      {
        "name": "phone"
      },
      {
        "name": "last_name"
      }
    ],
    "fields": [
      "cash_on_cash",
      "email",
      "equity_required",
      "finance_and_works",
      "first_name",
      "interest_cover",
      "interest_rate",
      "last_name",
      "lettable_area",
      "loan_to_value",
      "net_income",
      "phone",
      "professional_costs",
      "purchase_price",
      "tool",
      "total_acquisition_cost",
      "transfer_duty",
      "yield_on_price",
      "yield_on_total_cost"
    ],
    "legacyCRM": false,
    "action": "",
    "event": null,
    "computedPrivateFields": [
      "purchase_price",
      "net_income",
      "lettable_area",
      "transfer_duty",
      "professional_costs",
      "finance_and_works",
      "total_acquisition_cost",
      "loan_to_value",
      "interest_rate",
      "equity_required",
      "yield_on_price",
      "yield_on_total_cost",
      "cash_on_cash",
      "interest_cover"
    ]
  },
  "/brisbane-tenant-representation#tr-form": {
    "source": "/brisbane-tenant-representation#tr-form",
    "page": "/brisbane-tenant-representation",
    "form": "tr-form",
    "stream": "brisbane-tenant-representation",
    "family": "tenant",
    "route": "tenant",
    "controls": [
      {
        "type": "checkbox",
        "name": "botcheck"
      },
      {
        "name": "first_name",
        "type": "text",
        "required": null
      },
      {
        "name": "phone",
        "type": "tel"
      },
      {
        "name": "email",
        "type": "email",
        "required": null
      },
      {
        "name": "process_stage",
        "required": null
      },
      {
        "name": "business_name",
        "type": "text"
      },
      {
        "name": "preferred_location",
        "type": "text"
      },
      {
        "name": "premises_size",
        "type": "text"
      },
      {
        "name": "rent_budget",
        "type": "text"
      },
      {
        "name": "lease_expiry",
        "type": "text"
      },
      {
        "name": "requirement_context",
        "maxlength": "2000"
      }
    ],
    "fields": [
      "access_key",
      "botcheck",
      "business_name",
      "cta_clicked",
      "email",
      "enquiry_service",
      "enquiry_type",
      "first_name",
      "form_stream",
      "from_name",
      "gclid",
      "intent_family",
      "landing_page",
      "lease_expiry",
      "phone",
      "preferred_location",
      "premises_size",
      "process_stage",
      "redirect",
      "referrer",
      "rent_budget",
      "requirement",
      "requirement_context",
      "service_line",
      "subject",
      "utm_adgroup",
      "utm_campaign",
      "utm_content",
      "utm_medium",
      "utm_source",
      "utm_term",
      "website_submission_id"
    ],
    "legacyCRM": true,
    "action": "https://api.web3forms.com/submit",
    "event": "tenant_rep_form_submit"
  },
  "/buy-business-premises#enquiry-form": {
    "source": "/buy-business-premises#enquiry-form",
    "page": "/buy-business-premises",
    "form": "enquiry-form",
    "stream": "buy-business-premises-brief",
    "family": "buyer",
    "route": "buyer",
    "controls": [
      {
        "name": "first_name",
        "maxlength": "100",
        "required": null
      },
      {
        "name": "phone",
        "type": "tel",
        "maxlength": "40"
      },
      {
        "name": "email",
        "type": "email",
        "maxlength": "150",
        "required": null
      },
      {
        "name": "property_type",
        "required": null
      },
      {
        "name": "size"
      }
    ],
    "fields": [
      "buyer_type",
      "email",
      "enquiry_type",
      "first_name",
      "intent_family",
      "phone",
      "property_type",
      "requirement",
      "size"
    ],
    "legacyCRM": true,
    "action": "",
    "event": "buyer_agency_form_submit"
  },
  "/buyers-agency-investors#isf-form": {
    "source": "/buyers-agency-investors#isf-form",
    "page": "/buyers-agency-investors",
    "form": "isf-form",
    "stream": "buyers-agency-investors",
    "family": "buyer",
    "route": "buyer",
    "controls": [
      {
        "type": "checkbox",
        "name": "botcheck"
      },
      {
        "name": "first_name",
        "type": "text",
        "required": null
      },
      {
        "name": "last_name",
        "type": "text"
      },
      {
        "name": "email",
        "type": "email",
        "required": null
      },
      {
        "name": "phone",
        "type": "tel"
      },
      {
        "name": "budget"
      },
      {
        "name": "timing"
      },
      {
        "name": "preferred_location",
        "type": "text"
      },
      {
        "name": "listing_url",
        "type": "text",
        "maxlength": "500"
      }
    ],
    "fields": [
      "access_key",
      "botcheck",
      "budget",
      "buyer_type",
      "cta_clicked",
      "email",
      "enquiry_service",
      "enquiry_type",
      "first_name",
      "form_stream",
      "from_name",
      "gclid",
      "intent_family",
      "landing_page",
      "last_name",
      "listing_url",
      "phone",
      "preferred_location",
      "redirect",
      "referrer",
      "requirement",
      "service_line",
      "subject",
      "support_considered",
      "timing",
      "utm_adgroup",
      "utm_campaign",
      "utm_content",
      "utm_medium",
      "utm_source",
      "utm_term",
      "website_submission_id"
    ],
    "legacyCRM": true,
    "action": "https://api.web3forms.com/submit",
    "event": "buyer_agency_form_submit"
  },
  "/buyers-agency-owner-occupiers#isf-form": {
    "source": "/buyers-agency-owner-occupiers#isf-form",
    "page": "/buyers-agency-owner-occupiers",
    "form": "isf-form",
    "stream": "buyers-agency-owner-occupiers",
    "family": "buyer",
    "route": "buyer",
    "controls": [
      {
        "type": "checkbox",
        "name": "botcheck"
      },
      {
        "name": "first_name",
        "type": "text",
        "required": null
      },
      {
        "name": "email",
        "type": "email",
        "required": null
      },
      {
        "name": "phone",
        "type": "tel"
      },
      {
        "name": "last_name",
        "type": "text"
      },
      {
        "name": "budget"
      },
      {
        "name": "timing"
      },
      {
        "name": "preferred_location",
        "type": "text"
      },
      {
        "name": "property_type"
      },
      {
        "name": "listing_url",
        "type": "text",
        "maxlength": "500"
      },
      {
        "name": "smsf_purchase"
      }
    ],
    "fields": [
      "access_key",
      "botcheck",
      "budget",
      "buyer_type",
      "cta_clicked",
      "email",
      "enquiry_service",
      "enquiry_type",
      "first_name",
      "form_stream",
      "from_name",
      "gclid",
      "intent_family",
      "landing_page",
      "last_name",
      "listing_url",
      "phone",
      "preferred_location",
      "property_type",
      "redirect",
      "referrer",
      "requirement",
      "service_line",
      "smsf_purchase",
      "subject",
      "support_considered",
      "timing",
      "utm_adgroup",
      "utm_campaign",
      "utm_content",
      "utm_medium",
      "utm_source",
      "utm_term",
      "website_submission_id"
    ],
    "legacyCRM": true,
    "action": "https://api.web3forms.com/submit",
    "event": "buyer_agency_form_submit"
  },
  "/calculator#lead-form": {
    "source": "/calculator#lead-form",
    "page": "/calculator",
    "form": "lead-form",
    "stream": "enquiries",
    "family": "calculator",
    "route": "review",
    "controls": [
      {
        "name": "first_name"
      },
      {
        "name": "email",
        "type": "email",
        "required": null
      },
      {
        "name": "phone"
      },
      {
        "name": "last_name"
      }
    ],
    "fields": [
      "days_in_offset",
      "email",
      "estimated_annual_saving",
      "estimated_total_saving",
      "first_name",
      "holding_period",
      "interest_rate",
      "last_name",
      "monthly_rent",
      "phone",
      "tool"
    ],
    "legacyCRM": false,
    "action": "",
    "event": null,
    "computedPrivateFields": []
  },
  "/can-i-buy-the-building-my-business-rents#guide-form": {
    "source": "/can-i-buy-the-building-my-business-rents#guide-form",
    "page": "/can-i-buy-the-building-my-business-rents",
    "form": "guide-form",
    "stream": "can-i-buy-the-building-my-business-rents",
    "family": "guide",
    "route": "buyer",
    "controls": [
      {
        "type": "checkbox",
        "name": "botcheck"
      },
      {
        "name": "first_name",
        "maxlength": "100",
        "required": null
      },
      {
        "name": "last_name",
        "maxlength": "100"
      },
      {
        "name": "email",
        "type": "email",
        "maxlength": "320",
        "required": null
      },
      {
        "name": "phone",
        "type": "tel",
        "maxlength": "40"
      },
      {
        "name": "message",
        "maxlength": "5000"
      }
    ],
    "fields": [
      "access_key",
      "botcheck",
      "cta_clicked",
      "email",
      "enquiry_service",
      "first_name",
      "form_stream",
      "from_name",
      "gclid",
      "landing_page",
      "last_name",
      "message",
      "phone",
      "redirect",
      "referrer",
      "service_line",
      "subject",
      "utm_adgroup",
      "utm_campaign",
      "utm_content",
      "utm_medium",
      "utm_source",
      "utm_term",
      "website_submission_id"
    ],
    "legacyCRM": true,
    "action": "https://api.web3forms.com/submit",
    "event": "guide_enquiry_accepted"
  },
  "/changing-commercial-property-managers-brisbane#mgmt-form": {
    "source": "/changing-commercial-property-managers-brisbane#mgmt-form",
    "page": "/changing-commercial-property-managers-brisbane",
    "form": "mgmt-form",
    "stream": "changing-commercial-property-managers-brisbane",
    "family": "owner",
    "route": "owner",
    "controls": [
      {
        "type": "checkbox",
        "name": "botcheck"
      },
      {
        "name": "first_name",
        "type": "text",
        "maxlength": "100",
        "required": null
      },
      {
        "name": "last_name",
        "type": "text",
        "maxlength": "100"
      },
      {
        "name": "phone",
        "type": "tel",
        "maxlength": "40"
      },
      {
        "name": "email",
        "type": "email",
        "maxlength": "320",
        "required": null
      },
      {
        "name": "property_address",
        "type": "text",
        "maxlength": "500",
        "required": null
      },
      {
        "name": "owner_concern",
        "maxlength": "5000",
        "required": null
      }
    ],
    "fields": [
      "access_key",
      "botcheck",
      "cta_clicked",
      "email",
      "enquiry_service",
      "enquiry_type",
      "first_name",
      "form_stream",
      "from_name",
      "gclid",
      "intent_family",
      "landing_page",
      "last_name",
      "lead_offer",
      "owner_concern",
      "phone",
      "property_address",
      "referrer",
      "service_line",
      "subject",
      "utm_adgroup",
      "utm_campaign",
      "utm_content",
      "utm_medium",
      "utm_source",
      "utm_term",
      "website_submission_id"
    ],
    "legacyCRM": true,
    "action": "https://api.web3forms.com/submit",
    "event": null
  },
  "/commercial-buyer-advisory#isf-form": {
    "source": "/commercial-buyer-advisory#isf-form",
    "page": "/commercial-buyer-advisory",
    "form": "isf-form",
    "stream": "commercial-buyer-advisory",
    "family": "buyer",
    "route": "buyer",
    "controls": [
      {
        "type": "checkbox",
        "name": "botcheck"
      },
      {
        "name": "first_name",
        "type": "text",
        "required": null
      },
      {
        "name": "email",
        "type": "email",
        "required": null
      },
      {
        "name": "phone",
        "type": "tel"
      },
      {
        "name": "last_name",
        "type": "text"
      },
      {
        "name": "buyer_type"
      },
      {
        "name": "search_stage"
      },
      {
        "name": "budget"
      },
      {
        "name": "timing"
      },
      {
        "name": "preferred_location",
        "type": "text"
      },
      {
        "name": "listing_url",
        "type": "text",
        "maxlength": "500"
      }
    ],
    "fields": [
      "access_key",
      "botcheck",
      "budget",
      "buyer_type",
      "cta_clicked",
      "email",
      "enquiry_service",
      "enquiry_type",
      "first_name",
      "form_stream",
      "from_name",
      "gclid",
      "intent_family",
      "landing_page",
      "last_name",
      "listing_url",
      "phone",
      "preferred_location",
      "redirect",
      "referrer",
      "requirement",
      "search_stage",
      "service_line",
      "subject",
      "support_considered",
      "timing",
      "utm_adgroup",
      "utm_campaign",
      "utm_content",
      "utm_medium",
      "utm_source",
      "utm_term",
      "website_submission_id"
    ],
    "legacyCRM": true,
    "action": "https://api.web3forms.com/submit",
    "event": "buyer_agency_form_submit"
  },
  "/commercial-lease-make-good-negotiation-brisbane#guide-form": {
    "source": "/commercial-lease-make-good-negotiation-brisbane#guide-form",
    "page": "/commercial-lease-make-good-negotiation-brisbane",
    "form": "guide-form",
    "stream": "commercial-lease-make-good-negotiation-brisbane",
    "family": "guide",
    "route": "tenant",
    "controls": [
      {
        "type": "checkbox",
        "name": "botcheck"
      },
      {
        "name": "first_name",
        "maxlength": "100",
        "required": null
      },
      {
        "name": "last_name",
        "maxlength": "100"
      },
      {
        "name": "email",
        "type": "email",
        "maxlength": "320",
        "required": null
      },
      {
        "name": "phone",
        "type": "tel",
        "maxlength": "40"
      },
      {
        "name": "message",
        "maxlength": "5000"
      }
    ],
    "fields": [
      "access_key",
      "botcheck",
      "cta_clicked",
      "email",
      "enquiry_service",
      "first_name",
      "form_stream",
      "from_name",
      "gclid",
      "landing_page",
      "last_name",
      "message",
      "phone",
      "redirect",
      "referrer",
      "service_line",
      "subject",
      "utm_adgroup",
      "utm_campaign",
      "utm_content",
      "utm_medium",
      "utm_source",
      "utm_term",
      "website_submission_id"
    ],
    "legacyCRM": true,
    "action": "https://api.web3forms.com/submit",
    "event": "guide_enquiry_accepted"
  },
  "/commercial-property-buyers-agent#ba-form": {
    "source": "/commercial-property-buyers-agent#ba-form",
    "page": "/commercial-property-buyers-agent",
    "form": "ba-form",
    "stream": "commercial-property-buyers-agent",
    "family": "buyer",
    "route": "buyer",
    "controls": [
      {
        "type": "checkbox",
        "name": "botcheck"
      },
      {
        "name": "first_name",
        "type": "text",
        "required": null
      },
      {
        "name": "last_name",
        "type": "text"
      },
      {
        "name": "email",
        "type": "email",
        "required": null
      },
      {
        "name": "phone",
        "type": "tel"
      },
      {
        "name": "acquisition_context",
        "maxlength": "2000"
      }
    ],
    "fields": [
      "access_key",
      "acquisition_context",
      "botcheck",
      "buyer_type",
      "cta_clicked",
      "email",
      "enquiry_service",
      "enquiry_type",
      "first_name",
      "form_stream",
      "from_name",
      "gclid",
      "intent_family",
      "landing_page",
      "last_name",
      "phone",
      "redirect",
      "referrer",
      "requirement",
      "service_line",
      "subject",
      "utm_adgroup",
      "utm_campaign",
      "utm_content",
      "utm_medium",
      "utm_source",
      "utm_term",
      "website_submission_id"
    ],
    "legacyCRM": true,
    "action": "https://api.web3forms.com/submit",
    "event": "buyer_agency_form_submit"
  },
  "/commercial-property-investor-school#isf-form": {
    "source": "/commercial-property-investor-school#isf-form",
    "page": "/commercial-property-investor-school",
    "form": "isf-form",
    "stream": "commercial-property-investor-school",
    "family": "buyer",
    "route": "buyer",
    "controls": [
      {
        "type": "checkbox",
        "name": "botcheck"
      },
      {
        "name": "first_name",
        "type": "text",
        "required": null
      },
      {
        "name": "email",
        "type": "email",
        "required": null
      },
      {
        "name": "phone",
        "type": "tel"
      },
      {
        "name": "last_name",
        "type": "text"
      },
      {
        "name": "budget"
      },
      {
        "name": "timing"
      },
      {
        "name": "preferred_location",
        "type": "text"
      },
      {
        "name": "listing_url",
        "type": "text",
        "maxlength": "500"
      }
    ],
    "fields": [
      "access_key",
      "botcheck",
      "budget",
      "buyer_type",
      "cta_clicked",
      "email",
      "enquiry_service",
      "enquiry_type",
      "first_name",
      "form_stream",
      "from_name",
      "gclid",
      "intent_family",
      "landing_page",
      "last_name",
      "listing_url",
      "phone",
      "preferred_location",
      "redirect",
      "referrer",
      "requirement",
      "service_line",
      "subject",
      "timing",
      "utm_adgroup",
      "utm_campaign",
      "utm_content",
      "utm_medium",
      "utm_source",
      "utm_term",
      "website_submission_id"
    ],
    "legacyCRM": true,
    "action": "https://api.web3forms.com/submit",
    "event": "buyer_agency_form_submit"
  },
  "/commercial-property-leasing-vacancy#ba-form": {
    "source": "/commercial-property-leasing-vacancy#ba-form",
    "page": "/commercial-property-leasing-vacancy",
    "form": "ba-form",
    "stream": "commercial-property-leasing-vacancy",
    "family": "owner",
    "route": "owner",
    "controls": [
      {
        "type": "checkbox",
        "name": "botcheck"
      },
      {
        "name": "first_name",
        "type": "text",
        "required": null
      },
      {
        "name": "last_name",
        "type": "text"
      },
      {
        "name": "email",
        "type": "email",
        "required": null
      },
      {
        "name": "phone",
        "type": "tel"
      },
      {
        "name": "property_address",
        "type": "text",
        "required": null
      },
      {
        "name": "vacancy_status"
      },
      {
        "name": "expected_availability",
        "type": "text"
      },
      {
        "name": "vacancy_comments",
        "maxlength": "2000"
      }
    ],
    "fields": [
      "access_key",
      "botcheck",
      "cta_clicked",
      "email",
      "enquiry_service",
      "enquiry_type",
      "expected_availability",
      "first_name",
      "form_stream",
      "from_name",
      "gclid",
      "intent_family",
      "landing_page",
      "last_name",
      "lead_offer",
      "phone",
      "property_address",
      "referrer",
      "requirement",
      "service_line",
      "subject",
      "utm_adgroup",
      "utm_campaign",
      "utm_content",
      "utm_medium",
      "utm_source",
      "utm_term",
      "vacancy_comments",
      "vacancy_status",
      "website_submission_id"
    ],
    "legacyCRM": true,
    "action": "https://api.web3forms.com/submit",
    "event": null
  },
  "/commercial-property-management-fees-reddit#guide-form": {
    "source": "/commercial-property-management-fees-reddit#guide-form",
    "page": "/commercial-property-management-fees-reddit",
    "form": "guide-form",
    "stream": "commercial-property-management-fees-reddit",
    "family": "guide",
    "route": "review",
    "controls": [
      {
        "type": "checkbox",
        "name": "botcheck"
      },
      {
        "name": "first_name",
        "maxlength": "100",
        "required": null
      },
      {
        "name": "last_name",
        "maxlength": "100"
      },
      {
        "name": "email",
        "type": "email",
        "maxlength": "320",
        "required": null
      },
      {
        "name": "phone",
        "type": "tel",
        "maxlength": "40"
      },
      {
        "name": "message",
        "maxlength": "5000"
      }
    ],
    "fields": [
      "access_key",
      "botcheck",
      "cta_clicked",
      "email",
      "enquiry_service",
      "first_name",
      "form_stream",
      "from_name",
      "gclid",
      "landing_page",
      "last_name",
      "message",
      "phone",
      "redirect",
      "referrer",
      "service_line",
      "subject",
      "utm_adgroup",
      "utm_campaign",
      "utm_content",
      "utm_medium",
      "utm_source",
      "utm_term",
      "website_submission_id"
    ],
    "legacyCRM": true,
    "action": "https://api.web3forms.com/submit",
    "event": "guide_enquiry_accepted"
  },
  "/commercial-property-performance-review#pr-form": {
    "source": "/commercial-property-performance-review#pr-form",
    "page": "/commercial-property-performance-review",
    "form": "pr-form",
    "stream": "commercial-property-performance-review",
    "family": "owner",
    "route": "owner",
    "controls": [
      {
        "type": "checkbox",
        "name": "botcheck"
      },
      {
        "name": "first_name",
        "type": "text",
        "required": null
      },
      {
        "name": "last_name",
        "type": "text",
        "required": null
      },
      {
        "name": "email",
        "type": "email",
        "required": null
      },
      {
        "name": "property_address",
        "type": "text",
        "required": null
      },
      {
        "name": "phone",
        "type": "tel"
      },
      {
        "name": "property_status"
      },
      {
        "name": "owner_concern"
      }
    ],
    "fields": [
      "access_key",
      "botcheck",
      "cta_clicked",
      "email",
      "enquiry_service",
      "first_name",
      "form_stream",
      "from_name",
      "gclid",
      "intent_family",
      "landing_page",
      "last_name",
      "lead_offer",
      "owner_concern",
      "phone",
      "property_address",
      "property_status",
      "referrer",
      "service_line",
      "subject",
      "utm_adgroup",
      "utm_campaign",
      "utm_content",
      "utm_medium",
      "utm_source",
      "utm_term",
      "website_submission_id"
    ],
    "legacyCRM": true,
    "action": "https://api.web3forms.com/submit",
    "event": null
  },
  "/contact#appraisal-form": {
    "source": "/contact#appraisal-form",
    "page": "/contact",
    "form": "appraisal-form",
    "stream": "enquiries",
    "family": "contact",
    "route": "review",
    "controls": [
      {
        "type": "checkbox",
        "name": "botcheck"
      },
      {
        "type": "radio",
        "name": "enquiry_type",
        "value": "renew",
        "required": null
      },
      {
        "type": "radio",
        "name": "enquiry_type",
        "value": "relocate"
      },
      {
        "type": "radio",
        "name": "enquiry_type",
        "value": "buy"
      },
      {
        "type": "radio",
        "name": "enquiry_type",
        "value": "compare"
      },
      {
        "type": "radio",
        "name": "enquiry_type",
        "value": "unsure"
      },
      {
        "type": "radio",
        "name": "enquiry_type",
        "value": "acquisition"
      },
      {
        "type": "radio",
        "name": "enquiry_type",
        "value": "management"
      },
      {
        "type": "radio",
        "name": "enquiry_type",
        "value": "other"
      },
      {
        "name": "first_name",
        "type": "text",
        "required": null
      },
      {
        "name": "last_name",
        "type": "text"
      },
      {
        "name": "email",
        "type": "email",
        "required": null
      },
      {
        "name": "phone",
        "type": "tel"
      },
      {
        "name": "business_name",
        "type": "text"
      },
      {
        "name": "brief",
        "type": "text"
      },
      {
        "name": "budget",
        "type": "text"
      },
      {
        "name": "precincts",
        "type": "text"
      },
      {
        "name": "timing",
        "type": "text"
      },
      {
        "name": "tenant_requirement",
        "type": "text"
      },
      {
        "name": "tenant_expiry",
        "type": "text"
      },
      {
        "name": "budget",
        "type": "text"
      },
      {
        "name": "timing",
        "type": "text"
      },
      {
        "name": "tenant_requirement",
        "type": "text"
      },
      {
        "name": "tenant_location",
        "type": "text"
      },
      {
        "name": "tenant_expiry",
        "type": "text"
      },
      {
        "name": "tenant_option_date",
        "type": "text"
      },
      {
        "name": "notes"
      }
    ],
    "fields": [
      "access_key",
      "botcheck",
      "brief",
      "budget",
      "business_name",
      "email",
      "enquiry_type",
      "first_name",
      "form_stream",
      "from_name",
      "last_name",
      "notes",
      "phone",
      "precincts",
      "redirect",
      "subject",
      "tenant_expiry",
      "tenant_location",
      "tenant_option_date",
      "tenant_requirement",
      "timing"
    ],
    "legacyCRM": false,
    "action": "https://api.web3forms.com/submit",
    "event": null
  },
  "/cost-to-lease-commercial-property-brisbane#guide-form": {
    "source": "/cost-to-lease-commercial-property-brisbane#guide-form",
    "page": "/cost-to-lease-commercial-property-brisbane",
    "form": "guide-form",
    "stream": "cost-to-lease-commercial-property-brisbane",
    "family": "guide",
    "route": "tenant",
    "controls": [
      {
        "type": "checkbox",
        "name": "botcheck"
      },
      {
        "name": "first_name",
        "maxlength": "100",
        "required": null
      },
      {
        "name": "last_name",
        "maxlength": "100"
      },
      {
        "name": "email",
        "type": "email",
        "maxlength": "320",
        "required": null
      },
      {
        "name": "phone",
        "type": "tel",
        "maxlength": "40"
      },
      {
        "name": "message",
        "maxlength": "5000"
      }
    ],
    "fields": [
      "access_key",
      "botcheck",
      "cta_clicked",
      "email",
      "enquiry_service",
      "first_name",
      "form_stream",
      "from_name",
      "gclid",
      "landing_page",
      "last_name",
      "message",
      "phone",
      "redirect",
      "referrer",
      "service_line",
      "subject",
      "utm_adgroup",
      "utm_campaign",
      "utm_content",
      "utm_medium",
      "utm_source",
      "utm_term",
      "website_submission_id"
    ],
    "legacyCRM": true,
    "action": "https://api.web3forms.com/submit",
    "event": "guide_enquiry_accepted"
  },
  "/effective-rent#lead-form": {
    "source": "/effective-rent#lead-form",
    "page": "/effective-rent",
    "form": "lead-form",
    "stream": "enquiries",
    "family": "calculator",
    "route": "review",
    "controls": [
      {
        "name": "first_name"
      },
      {
        "name": "email",
        "type": "email",
        "required": null
      },
      {
        "name": "phone"
      },
      {
        "name": "last_name"
      }
    ],
    "fields": [
      "abatement",
      "annual_review",
      "discounted_effective_rent",
      "effective_rent",
      "effective_rent_over_term",
      "email",
      "face_rent",
      "face_rent_over_term",
      "first_name",
      "fitout_contribution",
      "last_name",
      "lease_term",
      "lettable_area",
      "other_incentive",
      "phone",
      "rent_basis",
      "rent_free",
      "rent_quoted_as",
      "tool",
      "total_incentive"
    ],
    "legacyCRM": false,
    "action": "",
    "event": null,
    "computedPrivateFields": [
      "lettable_area",
      "lease_term",
      "rent_quoted_as",
      "face_rent",
      "annual_review",
      "rent_free",
      "abatement",
      "fitout_contribution",
      "other_incentive",
      "total_incentive",
      "face_rent_over_term",
      "effective_rent_over_term",
      "rent_basis",
      "effective_rent",
      "discounted_effective_rent"
    ]
  },
  "/fractional-asset-management#ba-form": {
    "source": "/fractional-asset-management#ba-form",
    "page": "/fractional-asset-management",
    "form": "ba-form",
    "stream": "fractional-asset-management",
    "family": "owner",
    "route": "owner",
    "controls": [
      {
        "type": "checkbox",
        "name": "botcheck"
      },
      {
        "name": "first_name",
        "type": "text",
        "required": null
      },
      {
        "name": "last_name",
        "type": "text"
      },
      {
        "name": "email",
        "type": "email",
        "required": null
      },
      {
        "name": "phone",
        "type": "tel"
      },
      {
        "name": "property_address",
        "type": "text",
        "required": null
      },
      {
        "name": "owner_type"
      },
      {
        "name": "asset_type"
      },
      {
        "name": "asset_comments",
        "maxlength": "2000"
      }
    ],
    "fields": [
      "access_key",
      "asset_comments",
      "asset_type",
      "botcheck",
      "cta_clicked",
      "email",
      "enquiry_service",
      "enquiry_type",
      "first_name",
      "form_stream",
      "from_name",
      "gclid",
      "intent_family",
      "landing_page",
      "last_name",
      "lead_offer",
      "owner_type",
      "phone",
      "property_address",
      "referrer",
      "requirement",
      "service_line",
      "subject",
      "utm_adgroup",
      "utm_campaign",
      "utm_content",
      "utm_medium",
      "utm_source",
      "utm_term",
      "website_submission_id"
    ],
    "legacyCRM": true,
    "action": "https://api.web3forms.com/submit",
    "event": null
  },
  "/guide-lease-vs-buy#guide-form": {
    "source": "/guide-lease-vs-buy#guide-form",
    "page": "/guide-lease-vs-buy",
    "form": "guide-form",
    "stream": "guide-lease-vs-buy",
    "family": "guide",
    "route": "buyer",
    "controls": [
      {
        "type": "checkbox",
        "name": "botcheck"
      },
      {
        "name": "first_name",
        "maxlength": "100",
        "required": null
      },
      {
        "name": "last_name",
        "maxlength": "100"
      },
      {
        "name": "email",
        "type": "email",
        "maxlength": "320",
        "required": null
      },
      {
        "name": "phone",
        "type": "tel",
        "maxlength": "40"
      },
      {
        "name": "message",
        "maxlength": "5000"
      }
    ],
    "fields": [
      "access_key",
      "botcheck",
      "cta_clicked",
      "email",
      "enquiry_service",
      "first_name",
      "form_stream",
      "from_name",
      "gclid",
      "landing_page",
      "last_name",
      "message",
      "phone",
      "redirect",
      "referrer",
      "service_line",
      "subject",
      "utm_adgroup",
      "utm_campaign",
      "utm_content",
      "utm_medium",
      "utm_source",
      "utm_term",
      "website_submission_id"
    ],
    "legacyCRM": true,
    "action": "https://api.web3forms.com/submit",
    "event": "guide_enquiry_accepted"
  },
  "/how-do-i-find-commercial-premises-for-my-business-in-brisbane#guide-form": {
    "source": "/how-do-i-find-commercial-premises-for-my-business-in-brisbane#guide-form",
    "page": "/how-do-i-find-commercial-premises-for-my-business-in-brisbane",
    "form": "guide-form",
    "stream": "how-do-i-find-commercial-premises-for-my-business-in-brisbane",
    "family": "guide",
    "route": "tenant",
    "controls": [
      {
        "type": "checkbox",
        "name": "botcheck"
      },
      {
        "name": "first_name",
        "maxlength": "100",
        "required": null
      },
      {
        "name": "last_name",
        "maxlength": "100"
      },
      {
        "name": "email",
        "type": "email",
        "maxlength": "320",
        "required": null
      },
      {
        "name": "phone",
        "type": "tel",
        "maxlength": "40"
      },
      {
        "name": "message",
        "maxlength": "5000"
      }
    ],
    "fields": [
      "access_key",
      "botcheck",
      "cta_clicked",
      "email",
      "enquiry_service",
      "first_name",
      "form_stream",
      "from_name",
      "gclid",
      "landing_page",
      "last_name",
      "message",
      "phone",
      "redirect",
      "referrer",
      "service_line",
      "subject",
      "utm_adgroup",
      "utm_campaign",
      "utm_content",
      "utm_medium",
      "utm_source",
      "utm_term",
      "website_submission_id"
    ],
    "legacyCRM": true,
    "action": "https://api.web3forms.com/submit",
    "event": "guide_enquiry_accepted"
  },
  "/how-much-does-a-commercial-buyers-agent-cost-brisbane#guide-form": {
    "source": "/how-much-does-a-commercial-buyers-agent-cost-brisbane#guide-form",
    "page": "/how-much-does-a-commercial-buyers-agent-cost-brisbane",
    "form": "guide-form",
    "stream": "how-much-does-a-commercial-buyers-agent-cost-brisbane",
    "family": "guide",
    "route": "buyer",
    "controls": [
      {
        "type": "checkbox",
        "name": "botcheck"
      },
      {
        "name": "first_name",
        "maxlength": "100",
        "required": null
      },
      {
        "name": "last_name",
        "maxlength": "100"
      },
      {
        "name": "email",
        "type": "email",
        "maxlength": "320",
        "required": null
      },
      {
        "name": "phone",
        "type": "tel",
        "maxlength": "40"
      },
      {
        "name": "message",
        "maxlength": "5000"
      }
    ],
    "fields": [
      "access_key",
      "botcheck",
      "cta_clicked",
      "email",
      "enquiry_service",
      "first_name",
      "form_stream",
      "from_name",
      "gclid",
      "landing_page",
      "last_name",
      "message",
      "phone",
      "redirect",
      "referrer",
      "service_line",
      "subject",
      "utm_adgroup",
      "utm_campaign",
      "utm_content",
      "utm_medium",
      "utm_source",
      "utm_term",
      "website_submission_id"
    ],
    "legacyCRM": true,
    "action": "https://api.web3forms.com/submit",
    "event": "guide_enquiry_accepted"
  },
  "/how-much-does-a-commercial-tenant-representative-cost-brisbane#guide-form": {
    "source": "/how-much-does-a-commercial-tenant-representative-cost-brisbane#guide-form",
    "page": "/how-much-does-a-commercial-tenant-representative-cost-brisbane",
    "form": "guide-form",
    "stream": "how-much-does-a-commercial-tenant-representative-cost-brisbane",
    "family": "guide",
    "route": "tenant",
    "controls": [
      {
        "type": "checkbox",
        "name": "botcheck"
      },
      {
        "name": "first_name",
        "maxlength": "100",
        "required": null
      },
      {
        "name": "last_name",
        "maxlength": "100"
      },
      {
        "name": "email",
        "type": "email",
        "maxlength": "320",
        "required": null
      },
      {
        "name": "phone",
        "type": "tel",
        "maxlength": "40"
      },
      {
        "name": "message",
        "maxlength": "5000"
      }
    ],
    "fields": [
      "access_key",
      "botcheck",
      "cta_clicked",
      "email",
      "enquiry_service",
      "first_name",
      "form_stream",
      "from_name",
      "gclid",
      "landing_page",
      "last_name",
      "message",
      "phone",
      "redirect",
      "referrer",
      "service_line",
      "subject",
      "utm_adgroup",
      "utm_campaign",
      "utm_content",
      "utm_medium",
      "utm_source",
      "utm_term",
      "website_submission_id"
    ],
    "legacyCRM": true,
    "action": "https://api.web3forms.com/submit",
    "event": "guide_enquiry_accepted"
  },
  "/how-to-avoid-buying-the-wrong-commercial-property#guide-form": {
    "source": "/how-to-avoid-buying-the-wrong-commercial-property#guide-form",
    "page": "/how-to-avoid-buying-the-wrong-commercial-property",
    "form": "guide-form",
    "stream": "how-to-avoid-buying-the-wrong-commercial-property",
    "family": "guide",
    "route": "buyer",
    "controls": [
      {
        "type": "checkbox",
        "name": "botcheck"
      },
      {
        "name": "first_name",
        "maxlength": "100",
        "required": null
      },
      {
        "name": "last_name",
        "maxlength": "100"
      },
      {
        "name": "email",
        "type": "email",
        "maxlength": "320",
        "required": null
      },
      {
        "name": "phone",
        "type": "tel",
        "maxlength": "40"
      },
      {
        "name": "message",
        "maxlength": "5000"
      }
    ],
    "fields": [
      "access_key",
      "botcheck",
      "cta_clicked",
      "email",
      "enquiry_service",
      "first_name",
      "form_stream",
      "from_name",
      "gclid",
      "landing_page",
      "last_name",
      "message",
      "phone",
      "redirect",
      "referrer",
      "service_line",
      "subject",
      "utm_adgroup",
      "utm_campaign",
      "utm_content",
      "utm_medium",
      "utm_source",
      "utm_term",
      "website_submission_id"
    ],
    "legacyCRM": true,
    "action": "https://api.web3forms.com/submit",
    "event": "guide_enquiry_accepted"
  },
  "/how-to-calculate-commercial-rent#guide-form": {
    "source": "/how-to-calculate-commercial-rent#guide-form",
    "page": "/how-to-calculate-commercial-rent",
    "form": "guide-form",
    "stream": "how-to-calculate-commercial-rent",
    "family": "guide",
    "route": "tenant",
    "controls": [
      {
        "type": "checkbox",
        "name": "botcheck"
      },
      {
        "name": "first_name",
        "maxlength": "100",
        "required": null
      },
      {
        "name": "last_name",
        "maxlength": "100"
      },
      {
        "name": "email",
        "type": "email",
        "maxlength": "320",
        "required": null
      },
      {
        "name": "phone",
        "type": "tel",
        "maxlength": "40"
      },
      {
        "name": "message",
        "maxlength": "5000"
      }
    ],
    "fields": [
      "access_key",
      "botcheck",
      "cta_clicked",
      "email",
      "enquiry_service",
      "first_name",
      "form_stream",
      "from_name",
      "gclid",
      "landing_page",
      "last_name",
      "message",
      "phone",
      "redirect",
      "referrer",
      "service_line",
      "subject",
      "utm_adgroup",
      "utm_campaign",
      "utm_content",
      "utm_medium",
      "utm_source",
      "utm_term",
      "website_submission_id"
    ],
    "legacyCRM": true,
    "action": "https://api.web3forms.com/submit",
    "event": "guide_enquiry_accepted"
  },
  "/how-to-choose-commercial-tenant-representative#guide-form": {
    "source": "/how-to-choose-commercial-tenant-representative#guide-form",
    "page": "/how-to-choose-commercial-tenant-representative",
    "form": "guide-form",
    "stream": "how-to-choose-commercial-tenant-representative",
    "family": "guide",
    "route": "tenant",
    "controls": [
      {
        "type": "checkbox",
        "name": "botcheck"
      },
      {
        "name": "first_name",
        "maxlength": "100",
        "required": null
      },
      {
        "name": "last_name",
        "maxlength": "100"
      },
      {
        "name": "email",
        "type": "email",
        "maxlength": "320",
        "required": null
      },
      {
        "name": "phone",
        "type": "tel",
        "maxlength": "40"
      },
      {
        "name": "message",
        "maxlength": "5000"
      }
    ],
    "fields": [
      "access_key",
      "botcheck",
      "cta_clicked",
      "email",
      "enquiry_service",
      "first_name",
      "form_stream",
      "from_name",
      "gclid",
      "landing_page",
      "last_name",
      "message",
      "phone",
      "redirect",
      "referrer",
      "service_line",
      "subject",
      "utm_adgroup",
      "utm_campaign",
      "utm_content",
      "utm_medium",
      "utm_source",
      "utm_term",
      "website_submission_id"
    ],
    "legacyCRM": true,
    "action": "https://api.web3forms.com/submit",
    "event": "guide_enquiry_accepted"
  },
  "/industrial-shed-buyers-agent#ba-form": {
    "source": "/industrial-shed-buyers-agent#ba-form",
    "page": "/industrial-shed-buyers-agent",
    "form": "ba-form",
    "stream": "commercial-property-buyers-agent",
    "family": "buyer",
    "route": "buyer",
    "controls": [
      {
        "type": "checkbox",
        "name": "botcheck"
      },
      {
        "name": "first_name",
        "type": "text",
        "required": null
      },
      {
        "name": "last_name",
        "type": "text"
      },
      {
        "name": "email",
        "type": "email",
        "required": null
      },
      {
        "name": "phone",
        "type": "tel"
      },
      {
        "name": "business_name",
        "type": "text"
      },
      {
        "name": "budget"
      },
      {
        "name": "purchase_timeframe"
      },
      {
        "name": "preferred_location",
        "type": "text"
      },
      {
        "name": "building_size",
        "type": "text"
      },
      {
        "name": "acquisition_context",
        "maxlength": "2000"
      }
    ],
    "fields": [
      "access_key",
      "acquisition_context",
      "botcheck",
      "budget",
      "building_size",
      "business_name",
      "buyer_type",
      "cta_clicked",
      "email",
      "enquiry_service",
      "enquiry_type",
      "first_name",
      "form_stream",
      "from_name",
      "gclid",
      "intent_family",
      "landing_page",
      "last_name",
      "phone",
      "preferred_location",
      "purchase_timeframe",
      "redirect",
      "referrer",
      "requirement",
      "service_line",
      "subject",
      "utm_adgroup",
      "utm_campaign",
      "utm_content",
      "utm_medium",
      "utm_source",
      "utm_term",
      "website_submission_id"
    ],
    "legacyCRM": true,
    "action": "https://api.web3forms.com/submit",
    "event": "buyer_agency_form_submit"
  },
  "/lease-vs-buy#lead-form": {
    "source": "/lease-vs-buy#lead-form",
    "page": "/lease-vs-buy",
    "form": "lead-form",
    "stream": "enquiries",
    "family": "calculator",
    "route": "review",
    "controls": [
      {
        "name": "first_name"
      },
      {
        "name": "email",
        "type": "email",
        "required": null
      },
      {
        "name": "phone"
      },
      {
        "name": "last_name"
      }
    ],
    "fields": [
      "acquisition_costs",
      "alternative_return",
      "analysis_period",
      "annual_net_rent",
      "annual_outgoings",
      "capital_growth",
      "crossover",
      "deposit",
      "email",
      "first_name",
      "interest_rate",
      "last_name",
      "lease_invested_capital",
      "loan_amount",
      "loan_structure",
      "net_advantage",
      "own_property_equity",
      "phone",
      "purchase_price",
      "sale_assumed",
      "tool",
      "total_initial_cash"
    ],
    "legacyCRM": false,
    "action": "",
    "event": null,
    "computedPrivateFields": []
  },
  "/occupancy-cost#lead-form": {
    "source": "/occupancy-cost#lead-form",
    "page": "/occupancy-cost",
    "form": "lead-form",
    "stream": "enquiries",
    "family": "calculator",
    "route": "review",
    "controls": [
      {
        "name": "first_name",
        "required": null
      },
      {
        "name": "last_name"
      },
      {
        "name": "email",
        "type": "email",
        "required": null
      },
      {
        "name": "phone"
      }
    ],
    "fields": [
      "annual_review",
      "email",
      "first_name",
      "fitout_treatment",
      "headcount",
      "last_name",
      "lease_term",
      "lowest_cost_option",
      "option_1",
      "option_2",
      "option_3",
      "phone",
      "saving_over_term",
      "tool"
    ],
    "legacyCRM": false,
    "action": "",
    "event": null,
    "computedPrivateFields": [
      "fitout_treatment"
    ]
  },
  "/refer-a-client#intro-form": {
    "source": "/refer-a-client#intro-form",
    "page": "/refer-a-client",
    "form": "intro-form",
    "stream": "referrals",
    "family": "referral",
    "route": "review",
    "controls": [
      {
        "type": "checkbox",
        "name": "botcheck"
      },
      {
        "type": "radio",
        "name": "service",
        "value": "renew",
        "required": null
      },
      {
        "type": "radio",
        "name": "service",
        "value": "relocate"
      },
      {
        "type": "radio",
        "name": "service",
        "value": "buy"
      },
      {
        "type": "radio",
        "name": "service",
        "value": "compare"
      },
      {
        "type": "radio",
        "name": "service",
        "value": "unsure"
      },
      {
        "name": "referrer_name",
        "type": "text",
        "required": null
      },
      {
        "name": "referrer_firm",
        "type": "text"
      },
      {
        "name": "email",
        "type": "email",
        "required": null
      },
      {
        "name": "referrer_phone",
        "type": "tel"
      },
      {
        "name": "client_name",
        "type": "text",
        "required": null
      },
      {
        "name": "client_email",
        "type": "email"
      },
      {
        "name": "client_phone",
        "type": "tel"
      },
      {
        "name": "requirement",
        "required": null
      },
      {
        "name": "consent",
        "type": "checkbox",
        "value": "yes",
        "required": null
      }
    ],
    "fields": [
      "access_key",
      "botcheck",
      "client_email",
      "client_name",
      "client_phone",
      "consent",
      "email",
      "form_stream",
      "from_name",
      "redirect",
      "referrer_firm",
      "referrer_name",
      "referrer_phone",
      "requirement",
      "service",
      "subject"
    ],
    "legacyCRM": false,
    "action": "https://api.web3forms.com/submit",
    "event": null
  },
  "/renew-or-relocate-commercial-premises-brisbane#guide-form": {
    "source": "/renew-or-relocate-commercial-premises-brisbane#guide-form",
    "page": "/renew-or-relocate-commercial-premises-brisbane",
    "form": "guide-form",
    "stream": "renew-or-relocate-commercial-premises-brisbane",
    "family": "guide",
    "route": "tenant",
    "controls": [
      {
        "type": "checkbox",
        "name": "botcheck"
      },
      {
        "name": "first_name",
        "maxlength": "100",
        "required": null
      },
      {
        "name": "last_name",
        "maxlength": "100"
      },
      {
        "name": "email",
        "type": "email",
        "maxlength": "320",
        "required": null
      },
      {
        "name": "phone",
        "type": "tel",
        "maxlength": "40"
      },
      {
        "name": "message",
        "maxlength": "5000"
      }
    ],
    "fields": [
      "access_key",
      "botcheck",
      "cta_clicked",
      "email",
      "enquiry_service",
      "first_name",
      "form_stream",
      "from_name",
      "gclid",
      "landing_page",
      "last_name",
      "message",
      "phone",
      "redirect",
      "referrer",
      "service_line",
      "subject",
      "utm_adgroup",
      "utm_campaign",
      "utm_content",
      "utm_medium",
      "utm_source",
      "utm_term",
      "website_submission_id"
    ],
    "legacyCRM": true,
    "action": "https://api.web3forms.com/submit",
    "event": "guide_enquiry_accepted"
  },
  "/renewal-vs-relocation#lead-form": {
    "source": "/renewal-vs-relocation#lead-form",
    "page": "/renewal-vs-relocation",
    "form": "lead-form",
    "stream": "enquiries",
    "family": "calculator",
    "route": "review",
    "controls": [
      {
        "name": "first_name"
      },
      {
        "name": "email",
        "type": "email",
        "required": null
      },
      {
        "name": "phone"
      },
      {
        "name": "last_name"
      }
    ],
    "fields": [
      "annual_review",
      "break_even_rent",
      "current_area",
      "email",
      "first_name",
      "last_name",
      "outcome",
      "phone",
      "relocation_capital",
      "relocation_terms",
      "relocation_total",
      "renewal_terms",
      "renewal_total",
      "term_compared",
      "tool"
    ],
    "legacyCRM": false,
    "action": "",
    "event": null,
    "computedPrivateFields": [
      "term_compared",
      "current_area",
      "renewal_terms",
      "relocation_terms",
      "relocation_capital",
      "renewal_total",
      "outcome",
      "break_even_rent"
    ]
  },
  "/rent-review#lead-form": {
    "source": "/rent-review#lead-form",
    "page": "/rent-review",
    "form": "lead-form",
    "stream": "enquiries",
    "family": "calculator",
    "route": "review",
    "controls": [
      {
        "name": "first_name"
      },
      {
        "name": "email",
        "type": "email",
        "required": null
      },
      {
        "name": "phone"
      },
      {
        "name": "last_name"
      }
    ],
    "fields": [
      "assumed_cpi",
      "current_rent",
      "effective_growth",
      "email",
      "final_year_rent",
      "first_name",
      "fixed_review",
      "last_name",
      "lease_term",
      "lettable_area",
      "phone",
      "review_basis",
      "review_frequency",
      "tool",
      "total_rent_over_term",
      "uplift_on_today"
    ],
    "legacyCRM": false,
    "action": "",
    "event": null,
    "computedPrivateFields": []
  },
  "/rental-reversion#lead-form": {
    "source": "/rental-reversion#lead-form",
    "page": "/rental-reversion",
    "form": "lead-form",
    "stream": "enquiries",
    "family": "calculator",
    "route": "review",
    "controls": [
      {
        "name": "first_name"
      },
      {
        "name": "email",
        "type": "email",
        "required": null
      },
      {
        "name": "phone"
      },
      {
        "name": "last_name"
      }
    ],
    "fields": [
      "cost_to_capture",
      "email",
      "first_name",
      "income_uplift",
      "last_name",
      "lettable_area",
      "market_net_rent",
      "market_net_yield",
      "market_rent_at_reversion",
      "market_rent_growth",
      "passing_net_rent",
      "phone",
      "price_or_value",
      "reversion",
      "tool",
      "value_on_passing",
      "value_on_reversion",
      "value_uplift",
      "years_to_reversion"
    ],
    "legacyCRM": false,
    "action": "",
    "event": null,
    "computedPrivateFields": [
      "lettable_area",
      "passing_net_rent",
      "market_net_rent",
      "years_to_reversion",
      "market_rent_growth",
      "market_rent_at_reversion",
      "reversion",
      "market_net_yield",
      "price_or_value",
      "cost_to_capture",
      "value_on_passing",
      "value_on_reversion",
      "value_uplift",
      "income_uplift"
    ]
  },
  "/smsf-commercial-property-calculator#sme-form": {
    "source": "/smsf-commercial-property-calculator#sme-form",
    "page": "/smsf-commercial-property-calculator",
    "form": "sme-form",
    "stream": "commercial-property-buyers-agent",
    "family": "owner",
    "route": "buyer",
    "controls": [
      {
        "type": "checkbox",
        "name": "botcheck"
      },
      {
        "name": "first_name",
        "type": "text",
        "required": null
      },
      {
        "name": "email",
        "type": "email",
        "required": null
      },
      {
        "name": "phone",
        "type": "tel",
        "required": null
      },
      {
        "type": "radio",
        "name": "buyer_type",
        "value": "Investment",
        "required": null
      },
      {
        "type": "radio",
        "name": "buyer_type",
        "value": "My business"
      },
      {
        "type": "radio",
        "name": "buyer_type",
        "value": "Still deciding"
      },
      {
        "name": "last_name",
        "type": "text"
      },
      {
        "name": "budget"
      },
      {
        "name": "preferred_location",
        "type": "text"
      },
      {
        "name": "acquisition_context",
        "maxlength": "2000"
      }
    ],
    "fields": [
      "access_key",
      "acquisition_context",
      "botcheck",
      "budget",
      "buyer_type",
      "cta_clicked",
      "email",
      "enquiry_service",
      "enquiry_type",
      "first_name",
      "form_stream",
      "from_name",
      "gclid",
      "intent_family",
      "landing_page",
      "last_name",
      "phone",
      "preferred_location",
      "redirect",
      "referrer",
      "requirement",
      "service_line",
      "subject",
      "utm_adgroup",
      "utm_campaign",
      "utm_content",
      "utm_medium",
      "utm_source",
      "utm_term",
      "website_submission_id"
    ],
    "legacyCRM": true,
    "action": "https://api.web3forms.com/submit",
    "event": null
  },
  "/smsf-owner-occupier-buyers-agent#ba-form": {
    "source": "/smsf-owner-occupier-buyers-agent#ba-form",
    "page": "/smsf-owner-occupier-buyers-agent",
    "form": "ba-form",
    "stream": "commercial-property-buyers-agent",
    "family": "buyer",
    "route": "buyer",
    "controls": [
      {
        "type": "checkbox",
        "name": "botcheck"
      },
      {
        "name": "first_name",
        "type": "text",
        "required": null
      },
      {
        "name": "last_name",
        "type": "text"
      },
      {
        "name": "email",
        "type": "email",
        "required": null
      },
      {
        "name": "phone",
        "type": "tel"
      },
      {
        "name": "process_stage"
      },
      {
        "name": "budget"
      },
      {
        "name": "preferred_location",
        "type": "text"
      },
      {
        "name": "acquisition_context",
        "maxlength": "2000"
      }
    ],
    "fields": [
      "access_key",
      "acquisition_context",
      "botcheck",
      "budget",
      "buyer_type",
      "cta_clicked",
      "email",
      "enquiry_service",
      "enquiry_type",
      "first_name",
      "form_stream",
      "from_name",
      "gclid",
      "intent_family",
      "landing_page",
      "last_name",
      "phone",
      "preferred_location",
      "process_stage",
      "redirect",
      "referrer",
      "requirement",
      "service_line",
      "smsf_purchase",
      "subject",
      "utm_adgroup",
      "utm_campaign",
      "utm_content",
      "utm_medium",
      "utm_source",
      "utm_term",
      "website_submission_id"
    ],
    "legacyCRM": true,
    "action": "https://api.web3forms.com/submit",
    "event": "buyer_agency_form_submit"
  },
  "/tenant-representation#tq-form": {
    "source": "/tenant-representation#tq-form",
    "page": "/tenant-representation",
    "form": "tq-form",
    "stream": "tenant-representation",
    "family": "tenant",
    "route": "tenant",
    "controls": [
      {
        "type": "checkbox",
        "name": "botcheck"
      },
      {
        "name": "enquiry_type",
        "required": null
      },
      {
        "name": "first_name",
        "type": "text",
        "required": null
      },
      {
        "name": "email",
        "type": "email",
        "required": null
      },
      {
        "name": "phone",
        "type": "tel"
      },
      {
        "name": "business_name",
        "type": "text"
      },
      {
        "name": "tenant_location",
        "type": "text"
      },
      {
        "name": "tenant_expiry",
        "type": "text"
      },
      {
        "name": "tenant_option_date",
        "type": "text"
      },
      {
        "name": "tenant_proposed_rent",
        "type": "number"
      },
      {
        "name": "tenant_proposal_received"
      },
      {
        "name": "tenant_response_deadline",
        "type": "text",
        "maxlength": "200"
      }
    ],
    "fields": [
      "access_key",
      "botcheck",
      "business_name",
      "cta_clicked",
      "email",
      "enquiry_type",
      "first_name",
      "form_stream",
      "from_name",
      "gclid",
      "landing_page",
      "lease_expiry",
      "message",
      "phone",
      "property_address",
      "redirect",
      "referrer",
      "service_line",
      "subject",
      "tenant_expiry",
      "tenant_location",
      "tenant_option_date",
      "tenant_proposal_received",
      "tenant_proposed_rent",
      "tenant_response_deadline",
      "utm_adgroup",
      "utm_campaign",
      "utm_content",
      "utm_medium",
      "utm_source",
      "utm_term",
      "website_submission_id"
    ],
    "legacyCRM": false,
    "action": "https://api.web3forms.com/submit",
    "event": "tenant_rep_form_submit"
  },
  "/vacancy-vs-rent-reduction#lead-form": {
    "source": "/vacancy-vs-rent-reduction#lead-form",
    "page": "/vacancy-vs-rent-reduction",
    "form": "lead-form",
    "stream": "enquiries",
    "family": "calculator",
    "route": "review",
    "controls": [
      {
        "name": "first_name"
      },
      {
        "name": "email",
        "type": "email",
        "required": null
      },
      {
        "name": "phone"
      },
      {
        "name": "last_name"
      }
    ],
    "fields": [
      "annual_review",
      "break_even_rent_now",
      "break_even_vacancy",
      "email",
      "first_name",
      "last_name",
      "lettable_area",
      "letting_fee",
      "net_income_accepting",
      "net_income_holding",
      "outcome",
      "outgoings_while_vacant",
      "period_assessed",
      "phone",
      "rent_achievable_now",
      "target_rent",
      "tool"
    ],
    "legacyCRM": false,
    "action": "",
    "event": null,
    "computedPrivateFields": [
      "lettable_area",
      "period_assessed",
      "outgoings_while_vacant",
      "annual_review",
      "letting_fee",
      "target_rent",
      "rent_achievable_now",
      "net_income_holding",
      "net_income_accepting",
      "outcome",
      "break_even_vacancy",
      "break_even_rent_now"
    ]
  },
  "/wale-calculator#lead-form": {
    "source": "/wale-calculator#lead-form",
    "page": "/wale-calculator",
    "form": "lead-form",
    "stream": "enquiries",
    "family": "calculator",
    "route": "review",
    "controls": [
      {
        "name": "first_name"
      },
      {
        "name": "email",
        "type": "email",
        "required": null
      },
      {
        "name": "phone"
      },
      {
        "name": "last_name"
      }
    ],
    "fields": [
      "calculated_as_at",
      "email",
      "first_name",
      "income_expiring_12_mths",
      "income_expiring_3_yrs",
      "largest_tenancy_share",
      "last_name",
      "phone",
      "tenancies",
      "tenancy_schedule",
      "tool",
      "total_passing_income",
      "wale_by_income"
    ],
    "legacyCRM": false,
    "action": "",
    "event": null,
    "computedPrivateFields": []
  },
  "/what-does-a-commercial-buyers-agent-do#guide-form": {
    "source": "/what-does-a-commercial-buyers-agent-do#guide-form",
    "page": "/what-does-a-commercial-buyers-agent-do",
    "form": "guide-form",
    "stream": "what-does-a-commercial-buyers-agent-do",
    "family": "guide",
    "route": "buyer",
    "controls": [
      {
        "type": "checkbox",
        "name": "botcheck"
      },
      {
        "name": "first_name",
        "maxlength": "100",
        "required": null
      },
      {
        "name": "last_name",
        "maxlength": "100"
      },
      {
        "name": "email",
        "type": "email",
        "maxlength": "320",
        "required": null
      },
      {
        "name": "phone",
        "type": "tel",
        "maxlength": "40"
      },
      {
        "name": "message",
        "maxlength": "5000"
      }
    ],
    "fields": [
      "access_key",
      "botcheck",
      "cta_clicked",
      "email",
      "enquiry_service",
      "first_name",
      "form_stream",
      "from_name",
      "gclid",
      "landing_page",
      "last_name",
      "message",
      "phone",
      "redirect",
      "referrer",
      "service_line",
      "subject",
      "utm_adgroup",
      "utm_campaign",
      "utm_content",
      "utm_medium",
      "utm_source",
      "utm_term",
      "website_submission_id"
    ],
    "legacyCRM": true,
    "action": "https://api.web3forms.com/submit",
    "event": "guide_enquiry_accepted"
  },
  "/who-can-negotiate-a-commercial-lease-on-my-behalf#guide-form": {
    "source": "/who-can-negotiate-a-commercial-lease-on-my-behalf#guide-form",
    "page": "/who-can-negotiate-a-commercial-lease-on-my-behalf",
    "form": "guide-form",
    "stream": "who-can-negotiate-a-commercial-lease-on-my-behalf",
    "family": "guide",
    "route": "tenant",
    "controls": [
      {
        "type": "checkbox",
        "name": "botcheck"
      },
      {
        "name": "first_name",
        "maxlength": "100",
        "required": null
      },
      {
        "name": "last_name",
        "maxlength": "100"
      },
      {
        "name": "email",
        "type": "email",
        "maxlength": "320",
        "required": null
      },
      {
        "name": "phone",
        "type": "tel",
        "maxlength": "40"
      },
      {
        "name": "message",
        "maxlength": "5000"
      }
    ],
    "fields": [
      "access_key",
      "botcheck",
      "cta_clicked",
      "email",
      "enquiry_service",
      "first_name",
      "form_stream",
      "from_name",
      "gclid",
      "landing_page",
      "last_name",
      "message",
      "phone",
      "redirect",
      "referrer",
      "service_line",
      "subject",
      "utm_adgroup",
      "utm_campaign",
      "utm_content",
      "utm_medium",
      "utm_source",
      "utm_term",
      "website_submission_id"
    ],
    "legacyCRM": true,
    "action": "https://api.web3forms.com/submit",
    "event": "guide_enquiry_accepted"
  },
  "/why-commercial-property-not-leasing#guide-form": {
    "source": "/why-commercial-property-not-leasing#guide-form",
    "page": "/why-commercial-property-not-leasing",
    "form": "guide-form",
    "stream": "why-commercial-property-not-leasing",
    "family": "guide",
    "route": "review",
    "controls": [
      {
        "type": "checkbox",
        "name": "botcheck"
      },
      {
        "name": "first_name",
        "maxlength": "100",
        "required": null
      },
      {
        "name": "last_name",
        "maxlength": "100"
      },
      {
        "name": "email",
        "type": "email",
        "maxlength": "320",
        "required": null
      },
      {
        "name": "phone",
        "type": "tel",
        "maxlength": "40"
      },
      {
        "name": "message",
        "maxlength": "5000"
      }
    ],
    "fields": [
      "access_key",
      "botcheck",
      "cta_clicked",
      "email",
      "enquiry_service",
      "first_name",
      "form_stream",
      "from_name",
      "gclid",
      "landing_page",
      "last_name",
      "message",
      "phone",
      "redirect",
      "referrer",
      "service_line",
      "subject",
      "utm_adgroup",
      "utm_campaign",
      "utm_content",
      "utm_medium",
      "utm_source",
      "utm_term",
      "website_submission_id"
    ],
    "legacyCRM": true,
    "action": "https://api.web3forms.com/submit",
    "event": "guide_enquiry_accepted"
  },
  "/yield-value#lead-form": {
    "source": "/yield-value#lead-form",
    "page": "/yield-value",
    "form": "lead-form",
    "stream": "enquiries",
    "family": "calculator",
    "route": "review",
    "controls": [
      {
        "name": "first_name"
      },
      {
        "name": "email",
        "type": "email",
        "required": null
      },
      {
        "name": "phone"
      },
      {
        "name": "last_name"
      }
    ],
    "fields": [
      "acquisition_costs",
      "annual_gross_rent",
      "capital_rate",
      "email",
      "first_name",
      "gross_yield",
      "last_name",
      "lettable_area",
      "net_income",
      "net_yield",
      "outgoings_recovered",
      "phone",
      "price_or_value",
      "solving_for",
      "tool",
      "total_outgoings",
      "vacancy_allowance",
      "yield_on_total_cost"
    ],
    "legacyCRM": false,
    "action": "",
    "event": null,
    "computedPrivateFields": []
  },
  "/referrals-agents#referral-live": {
    "source": "/referrals-agents#referral-live",
    "page": "/referrals-agents",
    "form": "referral-live",
    "stream": "referrals",
    "family": "agreement",
    "route": "review",
    "controls": [
      {
        "name": "referring_agent_name",
        "required": true,
        "groups": []
      },
      {
        "name": "agency",
        "required": false,
        "groups": []
      },
      {
        "name": "email",
        "required": true,
        "groups": []
      },
      {
        "name": "phone",
        "required": false,
        "groups": []
      },
      {
        "name": "property_address",
        "required": true,
        "groups": []
      },
      {
        "name": "current_gross_rent",
        "required": false,
        "groups": []
      },
      {
        "name": "owner_entity_name",
        "required": false,
        "groups": []
      },
      {
        "name": "owner_contact_name",
        "required": false,
        "groups": []
      },
      {
        "name": "owner_mobile",
        "required": false,
        "groups": []
      },
      {
        "name": "owner_email",
        "required": false,
        "groups": []
      },
      {
        "name": "notes",
        "required": false,
        "groups": []
      },
      {
        "name": "agreement_accepted",
        "required": true,
        "groups": []
      },
      {
        "name": "accepted_at_utc",
        "required": false,
        "groups": []
      },
      {
        "name": "accepted_at_brisbane",
        "required": false,
        "groups": []
      },
      {
        "name": "submission_id",
        "required": false,
        "groups": []
      },
      {
        "name": "agreement_text",
        "required": false,
        "groups": []
      },
      {
        "name": "agreement_disclaimer",
        "required": false,
        "groups": []
      },
      {
        "name": "page",
        "required": false,
        "groups": []
      }
    ],
    "fields": [
      "accepted_at_brisbane",
      "accepted_at_utc",
      "agency",
      "agreement_accepted",
      "agreement_disclaimer",
      "agreement_text",
      "current_gross_rent",
      "email",
      "notes",
      "owner_contact_name",
      "owner_email",
      "owner_entity_name",
      "owner_mobile",
      "page",
      "phone",
      "property_address",
      "referring_agent_name",
      "submission_id"
    ],
    "legacyCRM": false,
    "action": "button-driven",
    "event": null
  },
  "/buy-business-premises-brisbane#dynamic-contact-step": {
    "source": "/buy-business-premises-brisbane#dynamic-contact-step",
    "page": "/buy-business-premises-brisbane",
    "form": "dynamic-contact-step",
    "stream": "buy-premises-ads",
    "family": "buyer",
    "route": "buyer",
    "controls": [
      {
        "name": "first_name",
        "required": true,
        "groups": []
      },
      {
        "name": "email",
        "required": true,
        "groups": []
      },
      {
        "name": "phone",
        "required": false,
        "groups": []
      },
      {
        "name": "property_type",
        "required": false,
        "groups": []
      },
      {
        "name": "preferred_location",
        "required": false,
        "groups": []
      },
      {
        "name": "budget",
        "required": false,
        "groups": []
      },
      {
        "name": "timing",
        "required": false,
        "groups": []
      },
      {
        "name": "requirement",
        "required": false,
        "groups": []
      },
      {
        "name": "business_name",
        "required": false,
        "groups": []
      },
      {
        "name": "property_identified",
        "required": false,
        "groups": []
      },
      {
        "name": "property_address",
        "required": false,
        "groups": []
      },
      {
        "name": "listing_url",
        "required": false,
        "groups": []
      }
    ],
    "fields": [
      "budget",
      "business_name",
      "buyer_type",
      "email",
      "enquiry_type",
      "first_name",
      "intent_family",
      "listing_url",
      "phone",
      "preferred_location",
      "property_address",
      "property_identified",
      "property_type",
      "requirement",
      "timing"
    ],
    "legacyCRM": true,
    "action": "dynamic custom controller",
    "event": "buyer_agency_form_submit"
  },
  "/how-far-before-my-commercial-lease-expires-should-i-start-looking#guide-form": {
    "source": "/how-far-before-my-commercial-lease-expires-should-i-start-looking#guide-form",
    "page": "/how-far-before-my-commercial-lease-expires-should-i-start-looking",
    "form": "guide-form",
    "stream": "how-far-before-my-commercial-lease-expires-should-i-start-looking",
    "family": "guide",
    "route": "tenant",
    "controls": [
      {
        "type": "checkbox",
        "name": "botcheck"
      },
      {
        "name": "first_name",
        "maxlength": "100",
        "required": null
      },
      {
        "name": "last_name",
        "maxlength": "100"
      },
      {
        "name": "email",
        "type": "email",
        "maxlength": "320",
        "required": null
      },
      {
        "name": "phone",
        "type": "tel",
        "maxlength": "40"
      },
      {
        "name": "message",
        "maxlength": "5000"
      }
    ],
    "fields": [
      "access_key",
      "botcheck",
      "cta_clicked",
      "email",
      "enquiry_service",
      "first_name",
      "form_stream",
      "from_name",
      "gclid",
      "landing_page",
      "last_name",
      "message",
      "phone",
      "redirect",
      "referrer",
      "service_line",
      "subject",
      "utm_adgroup",
      "utm_campaign",
      "utm_content",
      "utm_medium",
      "utm_source",
      "utm_term",
      "website_submission_id"
    ],
    "legacyCRM": true,
    "action": "https://api.web3forms.com/submit",
    "event": "guide_enquiry_accepted"
  }
};
