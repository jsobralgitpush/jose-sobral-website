---
title: "How We Built a Subscription Engine with Zoop Webhooks"
date: "2022-12-20"
lang: "en"
source: "https://dev.to/reservaink/subscription-subscription-flow-55li"
topics: [Applications]
---

In early 2021, we moved Reserva INK’s payment processing from [Pagar.me](https://pagar.me/) to [Zoop](https://zoop.com.br/). One question kept coming up during the migration. **If a payment fails in the morning, when should the seller lose access to their store?**

The answer depended on how we handled billing dates, subscription state and webhook events. We wrote this guide so that anyone on the team could look up one part of the flow without having to read the whole thing.

- [How the two integrations differed](#integrations)
- [Webhooks and expiration](#expiration)
- [Subscription fields](#fields)
- [Events and example payloads](#events)
- [Use cases in the application](#handlers)

*This guide describes our integration at the time of the migration. The payloads below use example identifiers and customer details.*

<h3 id="integrations">1. How the two integrations differed</h3>

For many of us, this was the biggest technical challenge of our careers at the time. We underestimated the work involved in replacing a subscription engine. Our previous system didn’t suspend service when a subscription expired, so we had no experience implementing that behavior.

We were eager to ship the first version. That was a risky choice for a payments migration, especially while so much of what we knew was still in people’s heads. We spent more than two months after deployment fixing bugs and adapting the new workflows. Writing down the decisions was one way of making that experience useful to the next developer.

#### Fetching a subscription

Pagar.me’s Ruby library gave us ready-made methods for the operations we needed. Looking up a subscription took just a few lines.

```ruby
require 'pagarme'

PagarMe.api_key = "YOUR_API_KEY"

subscription_id = "SUBSCRIPTION_ID"
subscription = PagarMe::Subscription.find_by_id(subscription_id)
```

With Zoop we built four pieces on our side. First, we put the API paths and request logic in an endpoint class.

```ruby
# app/ service_layers/zoop/plans_and_subscriptions/api/endpoints.rb

class Zoop::PlansAndSubscriptions::Api::Endpoints
  def initialize(client, clientV2)
    @client = client
    @clientV2 = clientV2
  end

...

  def subscription_details(subscription_id:)
    path = "subscriptions/#{subscription_id}"
    data = { subscription_id: subscription_id }
    response = @clientV2.get(path: path, data: data)
    begin
      JSON.parse(response)
    rescue =/ error

      puts "JSON Parse error =/ #{error}"
    end
  end
end
```

Next, we configured a client for each API version, including authentication. Here’s an excerpt from one of the clients.

```ruby
# app/ service_layers/zoop/auth/rest_client_api.rb

class Zoop::Auth::RestClientApi
  def initialize
    @api_key = 'key'
    @mkt_place_id = 'key'
    @api_url = 'key'
  end

  def post(path:,data:)
    url = url(path)
    Rails.logger.info data

    request = RestClient::Request.new(method: :post, url: url,payload: data, user: @api_key)
    response = request.execute

    response
  end
...
end
```

We then added an intermediate class so the rest of our application could request subscription details without having to construct the clients itself.

```ruby
# app/ service_layers/zoop/plans_and_subscriptions/subscriptions/details.rb

class Zoop::PlansAndSubscriptions::Subscriptions::Details
    def initialize(subscription_id:)
        @subscription_id = subscription_id
        @endpoints = Zoop::PlansAndSubscriptions::Api::Endpoints.new(Zoop::Auth::RestClientApi.new, Zoop::Auth::RestClientApiV2.new)
    end

    def execute
        subscription_details = @endpoints.subscription_details(subscription_id: @subscription_id)
    end
end
```

Finally, we could fetch the subscription.

```ruby
subscription_details = Zoop::PlansAndSubscriptions::Subscriptions::Details.new(
subscription_id: @subscription.zoop_subscription_id).execute
```

#### Reading a response

With Pagar.me, we could call a method to get the end of a billing period.

```ruby
irb(main):003:0> PagarMe::Subscription.all.last.current_period_end
RestClient.get "https://api.pagar.me/1/subscriptions", "{\"page\":1,\"count\":10}", "Accept"=>"application/json", "Content-Length"=>"21", "Content-Type"=>"application/json; charset=utf8", "User-Agent"=>"pagarme-ruby/2.4.0", "X-PagarMe-User-Agent"=>"pagarme-ruby/2.4.0"
# => 200 OK | application/json 19666 bytes, 0.15s
=> "2021-03-10T00:27:31.849Z"
irb(main):004:0>
```

With Zoop, we received JSON. Once we’d parsed the response, we could look up `expiration_date` in the resulting hash.

```ruby
subscription_details = Zoop::PlansAndSubscriptions::Subscriptions::Details.new(
  subscription_id: subscription.zoop_subscription_id
).execute

subscription_details["expiration_date"]
# => "2021-06-10T08:56:02"
```

Changing how we fetched data was only the beginning. Pagar.me had handled parts of the subscription lifecycle for us. We needed to decide how renewals would work, when a subscription would expire and how to clean up overlapping subscriptions when a seller upgraded.

<h3 id="expiration">2. Webhooks and expiration</h3>

#### Listening for changes

We used webhooks to learn about changes on Zoop’s side. For instance, creating a subscription triggered `subscription.created`. Zoop sent the event to our application, where we could update our database and apply our own business rules.

#### Setting the expiration date ourselves

Our integration required us to tell Zoop when each subscription should expire. That raised a difficult question. How could we keep the expiration date in sync across both systems while supporting renewals and suspensions?

The key was to treat the next payment attempt and the end of access as two separate points in time. The use cases below show how we did that.

<h3 id="fields">3. Subscription fields</h3>

#### On Zoop

- `due_date` is the next scheduled charge.
- `expiration_date` is when the subscription expires.
- `due_since` records the last payment associated with the subscription in our integration.
- `status` is the current state, either `active`, `suspended` or `expired`.

#### On INK

- `expiration_date` mirrors Zoop’s expiration date.
- `store.is_active` determines whether the seller can make sales.
- `subscription.is_active` indicates whether that subscription gives the seller access. Without any active subscriptions, the store should normally be inactive.
- `trial` tells us whether the subscription is in its trial period.
- `status` mirrors Zoop’s subscription status.

<h3 id="events">4. Events and example payloads</h3>

These are the six events we listened for and the circumstances in which we expected each one.

#### subscription.created

During checkout, `process_subscription_checkout.rb` creates a subscription on Zoop. We expect the following event at that point.

```json
{
  "created_at": "2021-08-04T12:05:30+00:00",
  "payload": {
    "marketplace_id": "example_1",
    "suspended_at": null,
    "payment_method": "credit",
    "currency": "BRL",
    "expiration_date": null,
    "due_since": null,
    "amount": 49900,
    "updated_at": "2021-08-04T12:05:30+00:00",
    "created_at": "2021-08-04T12:05:30+00:00",
    "status": "active",
    "id": "example_2",
    "due_date": "2021-08-18",
    "on_behalf_of": "example_3",
    "plan": "example_4",
    "tolerance_period": null,
    "customer": "example_5"
  },
  "resource": "event",
  "status": "succeeded",
  "uri": "/v1/marketplaces/example_1/events/example_6",
  "id": "example_6",
  "dispatches": [
    {
      "created_at": "2021-08-04T12:05:40+00:00",
      "status": "succeeded",
      "replay": false,
      "webhook_id": "example_7"
    }
  ],
  "type": "subscription.created"
}
```

#### subscription.suspended

On `/user/subscription`, a seller with an active subscription can select **Suspend subscription**. That triggers the event handled by `handle_subscription_suspended_event.rb`.

```json
{
  "created_at": "2021-08-04T12:15:18+00:00",
  "payload": {
    "payment_method": "credit",
    "currency": "BRL",
    "tolerance_period": null,
    "updated_at": "2021-08-04T12:15:18+00:00",
    "expiration_date": "2021-08-18T23:00:00",
    "created_at": "2021-08-04T12:05:30+00:00",
    "customer": "example_1",
    "on_behalf_of": "example_2",
    "marketplace_id": "example_3",
    "amount": 49900,
    "suspended_at": "2021-08-04T12:15:18+00:00",
    "status": "suspended",
    "plan": "example_4",
    "due_date": "2021-08-18",
    "id": "example_5",
    "due_since": null
  },
  "resource": "event",
  "status": "succeeded",
  "uri": "/v1/marketplaces/example_3/events/example_6",
  "id": "example_6",
  "dispatches": [
    {
      "created_at": "2021-08-04T12:15:28+00:00",
      "status": "succeeded",
      "replay": false,
      "webhook_id": "example_7"
    }
  ],
  "type": "subscription.suspended"
}
```

#### subscription.expired

If the renewal payment doesn’t go through by the expiration date, an active subscription moves to `expired`.

```json
{
  "created_at": "2021-08-04T12:28:01+00:00",
  "payload": {
    "payment_method": "credit",
    "on_behalf_of": "example_1",
    "created_at": "2021-04-19T19:26:51+00:00",
    "suspended_at": null,
    "tolerance_period": null,
    "expiration_date": "2021-06-10T09:01:54",
    "amount": 12900,
    "updated_at": "2021-08-04T12:28:01+00:00",
    "id": "example_2",
    "plan": "example_3",
    "due_date": "2021-05-03",
    "customer": "example_4",
    "status": "expired",
    "due_since": null,
    "currency": "BRL",
    "marketplace_id": "example_5"
  },
  "resource": "event",
  "status": "succeeded",
  "uri": "/v1/marketplaces/example_5/events/example_6",
  "id": "example_6",
  "dispatches": [
    {
      "created_at": "2021-08-04T12:28:11+00:00",
      "status": "succeeded",
      "replay": false,
      "webhook_id": "example_7"
    }
  ],
  "type": "subscription.expired"
}
```

#### subscription.active

After suspending a subscription, the seller sees **Reactivate subscription** on the same page. Selecting it reactivates the subscription and triggers this event.

```json
{
  "created_at": "2021-08-04T12:58:40+00:00",
  "payload": {
    "payment_method": "credit",
    "currency": "BRL",
    "tolerance_period": null,
    "updated_at": "2021-08-04T12:58:40+00:00",
    "expiration_date": "2021-09-03T23:59:59",
    "created_at": "2021-06-16T13:52:43+00:00",
    "customer": "example_1",
    "on_behalf_of": "example_2",
    "marketplace_id": "example_3",
    "amount": 12900,
    "suspended_at": null,
    "status": "active",
    "plan": "example_4",
    "due_date": "2021-07-30",
    "id": "example_5",
    "due_since": "2021-06-30"
  },
  "resource": "event",
  "status": "succeeded",
  "uri": "/v1/marketplaces/example_3/events/example_6",
  "id": "example_6",
  "dispatches": [
    {
      "created_at": "2021-08-04T12:58:50+00:00",
      "status": "succeeded",
      "replay": false,
      "webhook_id": "example_7"
    }
  ],
  "type": "subscription.active"
}
```

#### invoice.overdue

At the time, subscriptions were the only recurring charges on our platform. Every invoice event we received therefore belonged to a subscription.

We expected `invoice.overdue` when the charge on the due date failed and the available payment attempts had been exhausted. A card might have insufficient credit, or the seller might have deleted a virtual card. Either way, we still hadn’t received payment.

```json
{
  "resource": "event",
  "created_at": "2021-08-04T13:02:13+00:00",
  "uri": "/v1/marketplaces/example_1/events/example_2",
  "status": "succeeded",
  "id": "example_2",
  "dispatches": [
    {
      "created_at": "2021-08-04T13:02:23+00:00",
      "webhook_id": "example_3",
      "status": "succeeded",
      "replay": false
    }
  ],
  "type": "invoice.overdue",
  "payload": {
    "id": "example_4",
    "setup_amount": null,
    "tolerance_period": null,
    "transactions": [],
    "description": null,
    "on_behalf_of": "example_5",
    "amount": 12900,
    "voided_at": null,
    "due_date": "2021-07-30T00:00:00",
    "status": "failed",
    "retries": 3,
    "payment_method": "credit",
    "paid_at": null,
    "subscription": "example_6",
    "expiration_date": null,
    "resource": "invoice",
    "invoice_customer": {
      "id": "customer_example",
      "taxpayer_id": "00000000000000",
      "email": "billing@example.com",
      "first_name": "Alex",
      "last_name": "Example"
    },
    "max_retries": 3
  }
}
```

#### invoice.paid

This event confirms payment. We can also retrieve the transaction ID from the invoice’s `transactions` array.

```json
{
  "resource": "event",
  "created_at": "2021-08-04T13:03:13+00:00",
  "uri": "/v1/marketplaces/example_1/events/example_2",
  "status": "succeeded",
  "id": "example_2",
  "dispatches": [
    {
      "created_at": "2021-08-04T13:03:23+00:00",
      "webhook_id": "example_3",
      "status": "succeeded",
      "replay": false
    }
  ],
  "type": "invoice.paid",
  "payload": {
    "payment_method": "credit",
    "status": "paid",
    "invoice_customer": {
      "id": "customer_example",
      "taxpayer_id": "00000000000000",
      "email": "billing@example.com",
      "first_name": "Alex",
      "last_name": "Example"
    },
    "amount": 12900,
    "voided_at": null,
    "description": null,
    "due_date": "2021-08-04T00:00:00",
    "setup_amount": null,
    "retries": 0,
    "tolerance_period": null,
    "resource": "invoice",
    "paid_at": "2021-08-04T13:03:13+00:00",
    "max_retries": 3,
    "transactions": [
      {
        "masked_card": "****0000",
        "card_brand": "MasterCard",
        "currency": "BRL",
        "id": "example_4"
      }
    ],
    "on_behalf_of": "example_5",
    "id": "example_6",
    "subscription": "example_7",
    "expiration_date": null
  }
}
```

<h3 id="handlers">5. Use cases in the application</h3>

Before looking at individual handlers, it helps to understand how we read the payloads and how we mapped events to actions.

#### Reading nested hashes with Hashie

We used the [Hashie gem](https://github.com/hashie/hashie) to work with the nested hashes we received from Zoop.

![Hashie extensions for Ruby hashes](/media/subscription-flow-13.png)

Take the `invoice.paid` payload above. If we store it in a variable called `event`, the path to the first transaction ID looks like this.

```ruby
event["payload"]["transactions"][0]["id"]
```

With Hashie, we could look up the transactions by key without spelling out every level of the hash.

```ruby
@event_params = event_params
@transactions = (@event_params.deep_find("transactions"))[0]
@transactions["id"]
```

We integrated it in three steps. First we added the modules in `app/services/hashie/` for `deep_find`, `deep_locate` and `deep_fetch`.

Then we built a presenter to convert incoming `ActionController::Parameters` into a hash with the Hashie extensions.

```ruby
class ParametersPresenter < BasePresenter
  def initialize(event_params:)
    @event_params = event_params
  end

  def build
    @event_params.permit! rescue nil
    hash_params = @event_params.to_h rescue @event_params

    hash_params.extend Hashie::Extensions::DeepFind
    hash_params.extend Hashie::Extensions::DeepFetch
    hash_params.extend Hashie::Extensions::DeepLocate
  end
end
```

Finally, each use case had a builder that passed the webhook parameters through the presenter.

```ruby
module Subscription::UseCases::Webhooks
  class HandleInvoicePaidEvent
    def self.build(event_params:)
      new(
        event_params: ParametersPresenter.new(event_params: event_params).build
      )
    end
  end
end
```

#### Mapping actions to events

This was our first project at INK using a [mind map](https://miro.com/app/board/o9J_lGnhzCo=/). For each user action, we drew the corresponding event in Zoop and the code it would trigger in our application. That helped us identify which fields each handler needed to update on each side.

#### Payment received

In `handle_invoice_paid_event.rb`, we run the following steps.

```ruby
# app/app_core/subscription/use_cases/webhooks/handle_invoice_paid.event.rb

    def execute
      set_active_status_into_db
      reactivate_status_into_zoop
      set_store_is_active
      set_subscription_is_active
      set_db_expiration_date
      set_zoop_expiration_date
      remove_trial
      create_subscription_invoice_record
    end
```

We set the status to `active` in both systems and enable the store and subscription. We clear the trial flag because the seller has paid. We also create a local `SubscriptionInvoice` record so we can retrieve the invoice easily.

To calculate the next expiration date, we add the plan interval in days to the payment date and use the end of that day. We update our database and schedule a job to update Zoop.

```ruby
def set_zoop_expiration_date
  current_expiration_date       = @subscription.expiration_date
  plan_days                     = @subscription.plan.interval

  Subscription::UpdateExpirationDateJob.perform_later(
    subscription: @subscription,
    expiration_date: plan_days.days.from_now.end_of_day.strftime('%Y-%m-%dT%H:%M:%S')
  )
end
```

**Why the end of the day?** The next charge runs at the beginning of the day. If it fails, the seller still has the rest of the day to make a payment before the subscription expires.

#### Overdue invoice

In `handle_invoice_overdue.rb`, we notify the seller about the card problem. We leave the subscription and store fields alone.

```ruby
def execute
  notify_invalid_credit_card_to_user
end
```

#### Subscription reactivated

In `handle_subscription_active_event.rb`, we set the local status back to `active`.

```ruby
def execute
  set_status
end
```

#### Subscription created

In `handle_subscription_created_event.rb`, we start the trial, set the status to `active` and set expiration to the end of the first payment due date. This gives the seller the same payment window as a renewal.

```ruby
def execute
  set_trial
  set_status
  set_db_expiration_date
  set_zoop_expiration_date
end
```

#### Subscription expired

In `handle_subscription_expired_event.rb`, we mark the subscription as `expired` and set its `is_active` flag to false. If the seller has no other active subscriptions, we deactivate the store.

```ruby
def execute
  set_status
  set_subscription_is_active
  handle_store_is_active
end
```

#### Subscription suspended

In `handle_subscription_suspended_event.rb`, we set the status to `suspended` and schedule a background job for the expiration date. When the job runs, it checks whether the seller still has an active subscription before deactivating the store.

```ruby
def execute
  set_status
  handle_store_block
end
```

Why schedule a job when we already have an expiration handler? A suspended subscription stays suspended after its expiration date. Zoop never sends the `subscription.expired` event for it. Here’s one we saw.

```json
{
  "payment_method": "credit",
  "currency": "BRL",
  "tolerance_period": null,
  "updated_at": "2021-06-10T11:56:04+00:00",
  "expiration_date": "2021-06-10T08:56:02",
  "created_at": "2021-02-25T13:21:57+00:00",
  "customer": "example_1",
  "on_behalf_of": "example_2",
  "marketplace_id": "example_3",
  "amount": 12900,
  "suspended_at": "2021-05-17T19:36:34+00:00",
  "status": "suspended",
  "plan": "example_4",
  "due_date": "2021-06-11",
  "id": "example_5",
  "due_since": "2021-03-11"
}
```

The expiration date, `2021-06-10T08:56:02`, had already passed when we retrieved this record. Its status was still `suspended`. Without the job, our expiration handler would never get a chance to deactivate the store.

#### Checkout

The checkout use case in `process_subscription_checkout.rb` creates the buyer, suspends the previous subscription and creates the new one. It then associates the card, saves the subscription locally and creates the store.

```ruby
def execute
    create_buyer_id
    suspend_old_subscription
    create_zoop_subscription
    associate_credit_card_to_customer
    create_subscription_database_subscription
    create_store
end
```

#### Reactivating a store after a failed payment

For a deactivated store, we provided a separate checkout at `/subscriptions/reactivation/checkout`. In `handle_subscription_reactivation_process.rb`, we associate a new card with the customer and issue a one-off invoice for immediate payment.

```ruby
def execute
    associate_new_credit_card_to_zoop_customer
    associate_new_credit_card_token_to_subscription
    create_single_invoice
end
```

Once that invoice is paid, the same `invoice.paid` handler reactivates the store.

#### Changing a credit card

For a routine card change, `handle_credit_card_change_process.rb` updates the customer’s card and the subscription’s card token without creating a new invoice.

```ruby
def execute
    associate_new_credit_card_to_zoop_customer
    associate_new_credit_card_token_to_subscription
end
```
