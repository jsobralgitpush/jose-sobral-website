---
title: "Adding Input Masks to the Reserva INK Dashboard"
date: "2022-12-20"
lang: "en"
source: "https://dev.to/jsobralgitpush/dashboard-mascara-de-campo-3ine"
topics: [Applications]
---

We shipped Dashboard 2.0 at Reserva INK in June 2021 the way we shipped most things back then. We started with the smallest version we could put in front of users. One of the details we left out of that first release was input masking.

When we came back to it, the challenge was figuring out which fields needed formatting, what each one should accept, and how to share those decisions with the next developer working on the dashboard.

### Mapping the forms

Our engineering team had been asking a bigger question. **How do we organize what we know so other developers can use it?** We were still working out the answer, and we’d love to hear how other teams handle it.

Our first experiment was a mind map. We could use color and connections between nodes to show how the pieces fit together. We started with the dashboard sections, including the INK panel, finances and products. Each section branched into the forms it contained.

Take the coupon creation form. We listed every input and worked out which mask it needed.

Each note on the map recorded the field name, its data type and the component identifier we’d use to apply the mask with jQuery.

| Coupon field | Data type | Mask class |
| --- | --- | --- |
| Code | String | `alphanumeric-single-word-mask` |
| Discount amount | Float | `float-mask` |
| Description | String | `alphanumeric-multiple-word-with-accent-mask` |
| Minimum cart value | Float | `float-mask` |
| Available coupons | Integer | `numeric-mask` |

We published the [input mask map on Figma](https://www.figma.com/community/file/1004055413396117089) so anyone on the team could look up a field. That was our first attempt at documenting a feature this way.

### Choosing a library

We chose [Igor Escobar’s jQuery Mask Plugin](https://igorescobar.github.io/jQuery-Mask-Plugin/docs.html). Its documentation was easy to follow, and we already used jQuery throughout the INK dashboard.

Two features helped us handle most of our inputs.

#### Matching individual characters

The plugin’s [translation rules](https://igorescobar.github.io/jQuery-Mask-Plugin/docs.html#translation) let you define a regular expression for each placeholder in a mask. Here’s the original rule we used for a color field intended to accept values like `#000000`.

```js
$('.hexadecimal-mask').mask(`BAAAAAAA`, {'translation': {
  B: {pattern: /[#]/},
  A: {pattern: /[A-Za-Z0-9]/}
}});
```

The first position, `B`, accepts only a hash sign. Each `A` accepts a letter or digit. There’s a subtle issue in that original snippet. It allows seven characters after the hash and accepts letters beyond F. For a six-digit hex color, use `BAAAAAA` and restrict `A` to `/[A-Fa-f0-9]/`.

#### Handling variable lengths

A Brazilian CPF has exactly 11 digits, and a date of birth also has a predictable format. But how many characters should we reserve for a first name or a discount amount?

We used the maximum field length and marked the placeholders as optional.

```js
$(".alphanumeric-single-word-mask").mask(`${'A'.repeat(200)}`, {'translation': {
  A: {pattern: /^[a-zA-Z0-9çÇ]/, optional: true},
}});
```

Here, `${'A'.repeat(200)}` creates 200 slots. With `optional: true`, users can stop typing before they fill the field. Whether the field must contain a value is a separate validation rule.

### The masks we created

We used CSS classes to connect the rules to the corresponding inputs. When a seller registers a store, for instance, they enter their CPF. The `cpf-mask` class lets them type digits while the plugin inserts the punctuation in `XXX.XXX.XXX-XX`.

Here’s the set of rules we used across the dashboard, including the original color mask.

```js
// app/assets/javascripts/dashboard/utils/mask.js

$(".alphabetic-multiple-words-with-accent-mask").mask(`${'A'.repeat(500)}`, {'translation': {
    A: {pattern: /^[a-zA-ZàèìòùÀÈÌÒÙáéíóúýÁÉÍÓÚÝâêîôûÂÊÎÔÛãñõÃÑÕäëïöüÿÄËÏÖÜŸçÇ_ ]/, optional: true},
  }});

  $(".alphabetic-single-word-with-accent-mask").mask(`${'A'.repeat(200)}`, {'translation': {
    A: {pattern: /^[a-zA-ZàèìòùÀÈÌÒÙáéíóúýÁÉÍÓÚÝâêîôûÂÊÎÔÛãñõÃÑÕäëïöüÿÄËÏÖÜŸçÇ]/, optional: true},
  }});

  $(".numeric-mask").mask(`${'0'.repeat(20)}`);

  $('.phone-mask').mask('(00) 00000-0000');

  $('.cpf-mask').mask('000.000.000-00', {reverse: true});

  $('.cnpj-mask').mask('00.000.000/0000-00', {reverse: true});

  $('.cep-mask').mask('00000-000');

  $(".alphanumeric-single-word-mask").mask(`${'A'.repeat(200)}`, {'translation': {
    A: {pattern: /^[a-zA-Z0-9çÇ]/, optional: true},
  }});

  $(".alphanumeric-single-word-with-accent-mask").mask(`${'A'.repeat(200)}`, {'translation': {
    A: {pattern: /^[a-zA-Z0-9àèìòùÀÈÌÒÙáéíóúýÁÉÍÓÚÝâêîôûÂÊÎÔÛãñõÃÑÕäëïöüÿÄËÏÖÜŸçÇ]/, optional: true},
  }});

  $(".alphanumeric-single-word-uppercase-mask").mask(`${'A'.repeat(200)}`, {'translation': {
    A: {pattern: /^[A-Z0-9Ç]/, optional: true},
  }});

  $(".alphanumeric-single-word-lowercase-mask").mask(`${'A'.repeat(200)}`, {'translation': {
    A: {pattern: /[a-z0-9]/, optional: true},
  }});

  $(".alphanumeric-multiple-word-with-accent-mask").mask(`${'A'.repeat(500)}`, {'translation': {
    A: {pattern: /^[a-zA-Z0-9àèìòùÀÈÌÒÙáéíóúýÁÉÍÓÚÝâêîôûÂÊÎÔÛãñõÃÑÕäëïöüÿÄËÏÖÜŸçÇ_ ]/, optional: true},
  }});

  $(".alphanumeric-multiple-word-with-accent-up-to-15-char-mask").mask(`${'A'.repeat(15)}`, {'translation': {
    A: {pattern: /^[a-zA-Z0-9àèìòùÀÈÌÒÙáéíóúýÁÉÍÓÚÝâêîôûÂÊÎÔÛãñõÃÑÕäëïöüÿÄËÏÖÜŸçÇ_ ]/, optional: true},
  }});

  $('.float-mask').mask(`1${'1'.repeat(50)}.11`, {'translation': {
    1: {pattern: /[0-9]/, optional: true}
  }});

  $('.art-price-mask').mask(`211.11`, {'translation': {
    1: {pattern: /[0-9]/, optional: true},
    2: {pattern: /[1]/, optional: true}
  }});

  $(".art-range-price").attr('type', 'number');

  $(".art-range-price").attr({
    "max" : 159,
    "min" : 59
  });


  $('.hexadecimal-mask').mask(`BAAAAAAA`, {'translation': {
    B: {pattern: /[#]/},
    A: {pattern: /[A-Z0-9]/}
  }});

  $('.social-media-mask').mask(`${'A'.repeat(200)}`, {'translation': {
    A: {pattern: /[A-Za-z0-9(),-_.,]/, optional: true}
  }});
```

### Applying a mask to a component

Once the rules were in place, we passed the appropriate `component_class` to each input. Here’s how we applied `float-mask` to the coupon discount field.

```html
<div class="col s12 m12 l6">
  <%= render partial: 'user/dashboard/components/input/text_field_with_helper', locals: {
    title: 'Discount amount',
    helper_text: 'Amount in BRL',
    name:'coupon[value]',
    component_class: "float-mask"
  } %>
</div>
```

That gave us a direct path from a field on the mind map to a class in the view and a rule in our JavaScript.

With love from INK,
Sobral
