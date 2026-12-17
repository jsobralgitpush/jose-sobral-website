---
title: "Why Does Django Use Regex for URL Routing?"
date: "2023-08-31"
lang: "en"
source: "https://dev.to/jsobralgitpush/django-best-practices-routing-hik"
topics: [Foundations]
---

### How Django organizes URLs

Django lets you build a project out of one or more apps. That structure supports several of Django’s [design principles](https://docs.djangoproject.com/en/4.2/misc/design-philosophies/), including separation of concerns and the ability to reuse apps across projects.

One setting ties those apps together at the routing level. `ROOT_URLCONF` points to the project’s top-level URL configuration. From there, you can hand off parts of the URL space to individual apps.

### Why regular expressions?

When I first encountered regular expressions in Django routes, they seemed like overengineering. Why learn a whole pattern language just to map a URL to a view? Two resources helped me understand the decision.

The first was [The Definitive Guide to Django](https://www.amazon.com.br/Definitive-Guide-Django-Development-Second/dp/143021936X). Here’s a route from the book, written with Django’s older routing API.

```python
from django.conf.urls.defaults import *
from mysite.views import current_datetime
urlpatterns = patterns('',
 (r'^time/$', current_datetime),
)
```

The important part is `^time/$`. The caret anchors the match at the start of the path, and the dollar sign anchors it at the end. Django has already stripped the leading slash when it checks this pattern.

- Without the dollar sign, `^time/` would also match the beginning of `/time/foo` and `/time/bar`.
- Without the caret, `time/$` could match the end of `/foo/bar/time/` in this example.
- With both anchors, only `/time/` matches.

My second resource was [a comment from Django co-creator Simon Willison](https://www.reddit.com/r/django/comments/4crxug/why_does_django_use_regexs_for_the_url_routing/).

![Simon Willison describes the early Django team’s URL design and regex benchmarks.](/media/django-url-routing-1.png)

The early team wanted clean URLs and the flexibility to describe many different patterns. They were initially concerned about performance, but their benchmarks showed that regular expressions were fast enough for the job.

What clicked for me was thinking of routing as **pattern matching**. For a straightforward path today, I’d use `path("time/", current_datetime)`. When a route needs a more precise pattern, Django also offers `re_path()`.

### Open source examples

- [Flagsmith’s API routes](https://github.com/Flagsmith/flagsmith/blob/main/api/api/urls/v1.py)
- [Healthchecks](https://github.com/healthchecks/healthchecks)
