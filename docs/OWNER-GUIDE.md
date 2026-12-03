# Owner guide

## Owner dashboard

The owner sidebar groups **Overview**, **Add property**, **Enquiries**, **Site visits**, **Blog & insights**, **Testimonials**, **Website content**, **Programmes** and **Business settings**.

- **Photos and brochures:** open a property and select **Upload photos & brochures** near the top. For a new property, save its essential details first. In **Photos, plans & brochures**, choose files, describe them and click **Upload files**. JPEG/PNG/WebP photographs and PDF brochures are supported. Choose **Site layout plan** for layout images. Set the cover and display order below each upload.
- **Specifications:** optional dimensions, development, utilities, approval category/reference, video, landmark rows and FAQ rows have their own **Save specifications & FAQs** button. Only enter verified information. Amenities accept one item per line. Archive hides a listing and its files while keeping the records; restoring returns it to a draft.
- **Enquiries:** search by customer name, phone or email; filter by category/status; save private notes and new/contacted/follow-up/converted/closed status. CSV export includes up to 5,000 matching records. Customer messages submitted through Contact appear here.
- **Site visits:** requests arrive as requested, never confirmed automatically. Call the customer to agree a time, then enter the agreed date/time and mark confirmed or rescheduled. Use completed/cancelled when appropriate. Saving does not send an email or WhatsApp notification.
- **Blog:** save a draft before adding images. Separate paragraphs with blank lines; use `## Heading` and `- List item`. HTML stays plain text. Check publish when ready. Categories and default metadata are editable under Website content.
- **Testimonials:** enter genuine feedback, optional rating/location/property and confirm publication permission. Save first to upload a photo. Uncheck publish to hide a testimonial.
- **Website content:** edit homepage sections, FAQs, footer, About mission/vision/values/team/milestones and other factual sections. Blank optional sections remain hidden. Headline, contact information and hero photo remain under Business settings.
- **Programmes:** all eight start disabled. Review and edit the text, confirm your business offers the service, and enable only the relevant pages. Disabled pages return 404 and accept no enquiries. No sample reviews, properties or test data will be deployed.

## Owner sign-in

Open `/admin/login` and sign in with your owner credentials. Open **Enquiries** to view customer submissions.

## First sign-in (fresh installations only)

1. Open `https://varaahiproperties.com/admin/setup`.
2. Enter the private one-time setup token delivered locally, choose a username and a unique password of at least 14 characters. Store the password in a password manager.
3. After setup, use `https://varaahiproperties.com/admin/login`. The setup page closes automatically once an owner exists. Ask the maintainer to remove `SETUP_TOKEN` from Cloudflare afterward.

## Add a property

1. Select **Add property**.
2. Enter the name, locality, category and area. The page address is suggested from the name; use lowercase letters, numbers and hyphens.
3. Leave price blank for **Price on request**, or enter the rupee amount and its unit (total or per area unit).
4. Add a plain-language description, road details, amenities and landmarks. Enter approval information only after verifying the documents.
5. Paste the property's actual Google Maps link or enter verified latitude **and** longitude. Do not guess a land parcel's coordinates.
6. Leave **Publish on the website** unchecked and save.
7. Upload genuine photos or a PDF brochure. Give each file a meaningful description. Choose the cover photo and order numbers. Lower numbers appear first.
8. For a plotted development, expand **Individual plots** and add plot numbers, dimensions and availability. These appear on the same project page.
9. Check the information, tick **Publish on the website**, and save. Tick **Feature on homepage** for up to three highlighted properties.

Photos are resized in your browser and saved as WebP, with smaller thumbnails. Keep original camera photos separately if you need archival quality. Upload on a reliable connection and keep the page open until it finishes. For replacement, upload the new file, select it as cover if needed, then delete the old file.

## Edit or remove

Open **Overview & listings → Manage**. Change price, availability, details or order and save. Uncheck **Publish** to hide the property immediately. Use **sold** or **on hold** when you want to keep a visible record. Permanent deletion removes the property's photos, plans and plot rows; related customer enquiries are retained without a property link.

## Enquiries

Open **Enquiries**, call or email the customer, then change the status to **contacted** or **closed**. Review closed enquiries regularly and delete those no longer needed. This system does not send email notifications; check the dashboard regularly.

## Business details

Use **Business settings** to update phone, WhatsApp, email, address, hours, homepage text and categories. For a homepage photo, copy the photo ID shown beneath a genuine photo in a published listing and paste it into **Homepage photo ID**. If that listing is unpublished, the site uses the labelled illustration instead.

## Security

Sign out on shared devices. Sessions expire after eight hours. **Account security & maintenance → Sign out all devices** invalidates every session. Contact your maintainer for password recovery; there is no public password-reset endpoint. Never share the setup token or password with prospective buyers.
