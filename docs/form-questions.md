# Zach AI questions, for building the form

18 steps: 15 questions, then first name, email and mobile. Show one question per step.

The form only collects answers. Scoring and writing happen on the Zach AI server, so the form must send the answers there as described in **Sending the answers** at the bottom. Do not score anything in the form.

Every question except 11 needs an answer. Answers are sent as the number shown next to each option (0, 1, 2...), not the text.

## Part 1: Finding, testing and scaling (questions 1 to 11)

### 1. Where are you right now with finding a winning product?
_Daily sales means the sales you make in one day._

- `0` I have not launched a product yet
- `1` I have launched products and none have worked yet
- `2` A product worked for a short time, then it died
- `3` A product sells but my daily sales are stuck
- `4` My store sells steadily and I want to push further

### 2. Which part of finding, testing and scaling a winner is hardest for you right now?
_Pick the one that costs you the most time or money._

- `0` Picking a product that can win
- `1` Knowing how much to spend and when to turn something off
- `2` Knowing when and how much to raise the budget
- `3` Making ads that get people to buy
- `4` Getting store visitors to buy
- `5` Keeping a winner going once it works

### 3. How do you pick a product to test?
_A product research tool is a site like Cal Data that shows what is selling._

- `0` I pick what I like or what seems like a good idea
- `1` I take the top sellers on a product research tool
- `2` I copy a product a store has been running for a month or more
- `3` I check a short list first, such as what the buyer wants, shipping weight and how many competitors run it
- `4` I do not have a steady method yet

### 4. How long do you let a test run before you decide?
_A test is the first days you spend on ads to see if a product sells._

- `0` I decide after the first day
- `1` At least 3 days, looking at spend and sales
- `2` A full week or more
- `3` I keep it running for weeks and hope it improves
- `4` I raise the budget as soon as I see a sale or two
- `5` I am not sure how long to wait

### 5. How do you know if your numbers are good?
_ROAS is the dollars of sales you get for each dollar spent on ads. Break-even ROAS is the point where you make no profit._

- `0` I look at total sales
- `1` I look at ROAS but I am not sure what number is good
- `2` I know my break-even ROAS and the number I aim for
- `3` I track sales but not what the average customer spends per order
- `4` I check one day at a time
- `5` I am not sure what to look at

### 6. When your numbers move, how do you change your budget?
_Budget here means what you spend on ads each day._

- `0` I raise it a lot in one jump when a day goes well
- `1` I raise it a little every day
- `2` I wait 2 to 3 good days, then raise it by a set percent
- `3` I cut or turn off ads the first day the numbers dip
- `4` I do not raise it because I am afraid of losing money
- `5` I have not had a profitable product yet

### 7. What kind of ads do you run?
_An angle is the reason a buyer should buy._

- `0` Mostly ads I copied from other stores, with none of my own
- `1` Ads I made without picking an angle first
- `2` Ads built around one clear angle for one type of buyer
- `3` One ad that worked and nothing new since
- `4` I do not run ads yet

### 8. How often do you add new ads?

- `0` Almost never
- `1` Only when my ads stop working
- `2` Every few days, with new ideas to test
- `3` I add many ads with no plan for what each one tests
- `4` I do not run ads yet

### 9. When someone lands on your product page, what do they see?
_Pick the one that sounds most like your page._

- `0` One product at one price
- `1` Mostly a discount
- `2` Bundles or free gifts that make buyers add more to the order
- `3` Few or no reviews and product photos
- `4` They leave and I'm not sure why
- `5` I do not have a store yet

### 10. Once you find a winner, what's your plan to keep it scaling?

- `0` Ride it until it dies, then start over
- `1` Have a backup product ready
- `2` Add channels like Google, Amazon or TikTok
- `3` I haven't thought that far
- `4` I do it all myself, so I'd have little time
- `5` I don't have a winner yet

### 11. In one or two sentences, what is the most frustrating thing about your store right now?
_Optional. Skip it if you want._

Free text, optional, up to 300 characters. Sent as `written`.

## Part 2: Where you are (questions 12 to 15)

### 12. How long have you been in dropshipping?

- `0` I have not started yet
- `1` Under 3 months
- `2` 3 to 12 months
- `3` 1 to 2 years
- `4` More than 2 years

### 13. How much can you put toward ads in the next 30 days?
_Choose the closest range. There is no wrong answer._

- `0` Nothing right now
- `1` Under $500
- `2` $500 to $2,000
- `3` $2,000 to $5,000
- `4` More than $5,000

### 14. How many hours a week can you work on your store?

- `0` Under 5
- `1` 5 to 10
- `2` 10 to 20
- `3` 20 to 40
- `4` More than 40

### 15. If Zach AI's 2027 roadmap showed you a clear path, how ready are you to work with someone on it?

- `0` Ready to start now
- `1` Within the next 30 days
- `2` Just learning for now
- `3` Not sure

## Part 3: Where to send your guide

- **First name** (required). Letters only, up to 40 characters.
- **Email** (required).
- **Mobile number** (required). 10 digits or more, or a + country code and 8 or more. Keep the button off until there is one.
- **Text message consent checkbox** (optional, unchecked by default). Show it under the mobile field with this text:

> By checking this box, I agree to receive text messages from Zach and the BrandBuilt team (My School Story LLC) at the mobile number I entered. Messages may include my guide, tips and offers. Message frequency varies. Message and data rates may apply. Reply STOP at any time to opt out. Consent is not required to get my guide. See the [PRIVACY POLICY LINK] and [TERMS LINK].

## Sending the answers

POST JSON to `https://<zach-ai-address>/api/submit`:

```json
{
  "choices": { "1": 0, "2": 3, "3": 1, "4": 1, "5": 2, "6": 2, "7": 2, "8": 2, "9": 0, "10": 3, "12": 2, "13": 2, "14": 3, "15": 0 },
  "written": "My ads get clicks but nobody buys",
  "firstName": "Sam",
  "email": "sam@example.com",
  "mobile": "+15551234567",
  "smsConsent": true
}
```

- `choices` maps each question number (1 to 10 and 12 to 15) to the option number picked.
- `written` is the answer to question 11, or `null` if skipped.
- `mobile` is required. `smsConsent` is their choice and can be false.

**Success (200):** `{ "id": "...", "token": "..." }`. Send the person to `https://<zach-ai-address>/result/<id>?t=<token>`. That page shows a loading screen, then their guide. The guide is emailed too.

**Something wrong (422):** `{ "errors": { "q4": "Pick one answer.", "email": "That email doesn't look right." } }`. Keys are `q1` to `q15`, `firstName`, `email` and `mobile`. Show each message next to its field.

**Too many tries (429):** `{ "error": "..." }`. Show the message.

If the form is on a different domain from the Zach AI app, the app has to allow that domain to send to it. Tell us the domain.

The ready-made version of this form already exists. This one line, placed where the form should go, adds it to any page:

```html
<script src="https://<zach-ai-address>/embed.js" async></script>
```
