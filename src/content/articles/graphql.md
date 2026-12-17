---
title: "The rise of GraphQL"
date: "2023-11-10"
lang: "en"
source: "https://blog.stackademic.com/the-rise-of-graphql-2c3ce484ebfd"
topics: [Applications]
---

![Graphql](/media/graphql0.png)

### The end of an Era

In the software industry, it is very common to see technologies and patterns rise and fall.

For instance, in the early days of the web, many websites relied on **Java Applets** to deliver interactive content. However, as web technologies evolved, Java Applets were criticized for their performance bottlenecks, security vulnerabilities, and the requirement for users to maintain the Java runtime environment. [Consequently, the web community shifted towards more secure and efficient solutions like HTML5, CSS3, and JavaScript frameworks](https://www.quora.com/Is-the-java-applet-dead).

Similarly, **SOAP** (Simple Object Access Protocol) was once a widely adopted protocol for exchanging structured information [before the rise of JSON](https://www.quora.com/Is-Simple-Object-Access-Protocol-S-O-A-P-still-in-use-Which-sector-mostly-What-is-the-traffic-share). Yet, it’s complex specification and heavyweight nature led developers to embrace **RESTful APIs**, [which offered a more service-oriented approach and greater accessibility on the client side.](https://www.infoq.com/articles/rest-soap/)

![Graphql](/media/graphql1.png)

Before GraphQL entered the scene, REST had been the reigning champion of web APIs. In fact, there are reasons for this: REST APIs are quite simple to implement and can usually answer very appropriately to one use case. They are easy to **cache,** to **design** and much more.

However, despite these advantages of REST, some core design principles of this style began causing limitations as applications became more complex. One limitation is that REST revolves around the concept of a **resource**.

To explain this concept, let’s take an example of an e-commerce platform and its pages:

- On homepage, multiple **Products** are displayedto your visitors.
- On product page, visitors can see details about a **Product** and add this one or many **RelatedProduct** to a **Cart.**
- On checkout page, a visitor adds their **UserInfo** and all related information to the purchase (**Address**, **BillingAddress**, **Coupons**, etc)

With REST, each of these entities — **Products**, **Cart**, **UserInfo**, **Address**, **BillingAddress**, and **Coupons** — are treated as separate resources, each with a single endpoint (/carts, /products, /coupons, etc.). This approach can lead to a lot of over- and under-fetching in modern systems. [As the Netflix explained in their tech blog in 2012](https://netflixtechblog.com/embracing-the-differences-inside-the-netflix-api-redesign-15fd8b3dc49d):

> Netflix has found substantial limitations in the traditional one-size- fits-all (OSFA) REST API approach. As a result, we have moved to a new, fully customizable API.  
> …  
> While effective, the problem with the OSFA approach is that its emphasis is to make it convenient for the API provider, not the API consumer.

SoundCloud was passing similar issues and solved the problem with the BFF (Backend for Frontend) approach, [which can be explained in this post made by Thoughtworks](https://medium.com/featured-insights/bff-soundcloud-b37525f1e04).

In September 2015, Facebook officially announced the release of GraphQL. [However, as early as 2012, they recognized the need for a new technology to be introduced to the community](https://engineering.fb.com/2015/09/14/core-infra/graphql-a-data-query-language/):

> We were frustrated with the differences between the data we wanted to use in our apps and the server queries they required. We don’t think of data in terms of resource URLs, secondary keys, or join tables; we think about it in terms of a graph of objects and the models we ultimately use in our apps like NSObjects or JSON. There was also a considerable amount of code to write on both the server to prepare the data and on the client to parse it.

This is the rise of the GraphQL era. Let’s take a closer look to this tool and learn something about it with the best players.

### Think in GraphQL

> Ask for what you need, get exactly that — graphql.org

Imagine speaking directly to your database in its own language, asking exactly what you want to know and telling it exactly what to do. That’s GraphQL. It’s like replacing an old keyboard to a voice recognition that understands your needs.

In this “voice recognition system” (our GraphQL analogy) you have three principles:

#### Queries — your questions

In GraphQL world, the query means the rule in which you can call for a graph of related entities. Let’s take a look in an example from [Github](https://docs.github.com/pt/graphql/reference/objects#commit) GraphQL public API:

```graphql
query Commit {
  id [ID!]
  message [String!]
  pushedDate [DateTime]
  repository [Repository!]
  author [GitActor]
  ...
}
```

In this query, you can ask things like:

- What’s the ID of this commit?
- What’s the message of this commit?
- Who is the author of this commit?

For each of these questions, you will receive a typed answer. As illustrated, the field ‘author’ returns an answer of type GitActor, whereas the field 'message' provides an answer of type String. The GitActor entity allows you to request a list of typed attributes [specified in the documentation:](https://docs.github.com/pt/graphql/reference/objects#gitactor)

```graphql
query GitActor {
  avatarURL [URI!]
  user [User]
  email [String]
  ...
}
```

Using this logic you can fetch entities, using a graph mentality, on a very custom way.

#### Mutation — your commands

The mutations in GraphQL context are the “commands” you can give to the server-side. In an analogy with REST, mutations would be represented by the POST, PUT and DELETE protocols, in which you are going to change (mutate) an entity. Let’s take a look into a “command” (mutation) called customerCreate from [Shopify public API](https://shopify.dev/docs/api/admin-graphql/2023-10/mutations/customerCreate):

```graphql
mutation customerCreate($input: CustomerInput!) {
  customerCreate(input: $input) {
    # customer and userErrors are the returns of this mutation
    customer {
      # choose the Customer attributes which you want in return in case
      # of a sucessful mutation
    }
    userErrors {
      field
      message
    }
  }
}

"input": {
  "acceptsMarketing": true,
  "acceptsMarketingUpdatedAt": "",
  "addresses": [
    {
      "address1": "",
      "address2": "",
      "city": "",
      "company": "",
      "country": "",
      "countryCode": "",
      "firstName": "",
      "id": "",
      "lastName": "",
      "phone": "",
      "province": "",
      "provinceCode": "",
      "zip": ""
    }
  ],
  "email": "",
  "emailMarketingConsent": {
    "consentUpdatedAt": "",
    "marketingOptInLevel": "",
    "marketingState": ""
  },
  "firstName": "",
  "id": "",
  ... many more ...
 }
```

#### Schema and types — grammar rules

This is the hardest part of choosing GraphQL: **design** **your schema.** To ask questions (queries) and to call commands (mutations), they need to be defined first. **The definition of all the questions and commands you can make are present in your schema.** This part is so critical to build your GraphQL API that we’re going to talk about it in detail on the next section.

### Schema Design

This section was inspired in the book [*Production Ready GraphQL*](https://productionreadygraphql.com/), chapter *GraphQL Schema Design*. I highly recommend read this chapter for a deep understanding of schema design; plus, the book is awesome.

Moving forward, build your schema, as we said, is the hardest part of use GraphQL. A good schema design could be the game changer to build an API which is easy and pleasure to use.

> APIs should be easy to use and hard to misuse — Joshua Bloch

That said, this section tries to cover some tips and directions of how to build your schema:

- **Take a client-first approach:** It could be tempting to design your API based on backend resources and entities but the most important thing is to think about client use cases. A very naive approach could be build a mutation called postUser, instead of createUser or even better depending on your domain, createCustomer, createBuyer, createFriendConnection, etc. In the example below, refund is not necessarily a database entity, but in a client-first approach, makes it easy for the client to navigate through app domain:

```graphql
mutation refundCreate($input: RefundInput!) {
  refundCreate(input: $input) {
    order {
      # Order fields
    }
    refund {
      # Refund fields
    }
    userErrors {
      field
      message
    }
  }
}
```

- **Make your schema expressive:** The schema should guide client towards good usage, documentation should be the cherry cake. Do not be afraid to provide different ways do to the same things in GraphQL

```graphql
// BAD
type Query {
  # Find a query by id or by name. Passing none or both
  # will result in a NotFound error.
  findProduct(id: ID, name: String): Product
}

// GOOD
type Query {
  productByID(id: ID!): Product
  productByName(name: String!): Product
}
```

- **Avoid the temptation of a very generic and clever schema:** Create specific fields and types that answer clearly your client use cases. In the example below, clients might not know what query refers to, and the server has to handle various types of searches.

```graphql
// BAD
type Query {
  search(query: String): [SearchResult]
}

union SearchResult = User | Product | Order

// GOOD
type Query {
  searchProducts(byName: String!): [Product]
  searchUsers(byUsername: String!): [User]
  searchOrders(byOrderNumber: String!): [Order]
}
```

### GraphQL vs REST

To prevent an industry tendency of “favorite technology” or a “silver bullet” that solves all the problems, this sections intend to make a comparative between REST and GraphQL. Let’s try to start this comparative using a [study made by the University of Paraná, in Brazil](https://www.researchgate.net/publication/335784769_REST_or_GraphQL_A_Performance_Comparative_Study#:~:text=The%20study%20describes%2C%20that%20in,transfer%20rate%20of%20data), comparing the performance between REST and GraphQL.

The study measured the performance of three test applications (designed by the research) , migrating from REST to GraphQL. These apps were designed for:

- **RocketBox**: Allows users to manage folders and upload their files, such as images, audio, video, and documents. The purpose of implementing this kind of application was to validate how the models of architectures in question behave when there are many operations with the machine’s hard disk, as is the case with the file upload functionality.
- **TwitterC**: Uses WebSocket protocol through the socket.io library to establish persistent real-time connections with the server, aiming to simulate the primary functionalities of the Twitter website.
- **Tech Teams**: Developed with the aim of project management for small technology teams. It may be the most generic in terms of functionality among the selected applications. The application performs basic management operations for projects and tasks, with tasks potentially consisting of several sub-tasks.

The study measured several aspects of performance using different workloads of requests per concurrence.

![Graphql](/media/graphql2.png)

First column tells the number of requests and the second the number of concurrence in these requests

One of these aspects, were the request time of each application showed in the table below:

![Graphql](/media/graphql3.png)

First column shows the requests/concurrence and the other ones the request time in milliseconds

As we can see from the results table, GraphQL was not the optimal solution for every use case. While TwitterC app had improvements for almost every workload, TechTeams did not have the same behavior.

In summary, constraints like the **nature of the application** and the **workload** of it are essential to figure out if migrating to GraphQL would be beneficial or not.

Now, leaving the research field, let’s take a look into a daily hypothetical scenario to compare both API designs.

Imagine you’re building a social media dashboard where you need to display a user’s profile, their latest posts, and their friend list. With REST, you might make one call to /users/{id} to fetch the user profile, another to /users/{id}/posts for their posts, and a third to /users/{id}/friends for their friend list.

Now, let’s rethink this with GraphQL. You send a single query asking for the user’s profile, posts, and friend list, and you get exactly that — all in one response, giving **an advantage over REST**. Here’s what the GraphQL query might look like for this use case:

```graphql
query GetUserProfile($id: ID!) {
  user(id: $id) {
    profile {
      name
      avatar
    }
    posts(limit: 5) {
      title
      content
      createdAt
    }
    friends(limit: 5) {
      name
      avatar
    }
  }
}
```

Of course this comes with a tradeoff and a **disanvantage of graphQL**: query complexity. To use GraphQL you will have to organize and think in graphs clearly to prevent adding any extra complexity to your application; this is directly related to a good Schema Design, previously mentioned.

Now, let’s point some Advantages and Disadvantages comparing GraphQL to REST:

**Advantages**

- **Roundtrips**: A single GraphQL query can retrieve all necessary data for a particular view, reducing over and under fetching issues.
- **Strongly Typed**: GraphQL schemas are strongly typed. This allows for better validation and introspection, enhancing API discoverability and documentation.

**Disadvantages**

- **Query Complexity**: Complex queries can be resource-intensive and slow to execute.
- **Rate Limiting**: Traditional rate limiting by endpoint becomes challenging since a single endpoint can yield vast amounts of data.
- **Caching**: Traditional caching mechanisms tailored for REST don’t directly apply to GraphQL.

For a further reading in this comparison, take a look into [this article from Free Code Camp](https://www.freecodecamp.org/news/rest-vs-graphql-apis/).

### Learning from the best

To finish, I highly recommend exploring the public GraphQL APIs provided by [Shopify](https://shopify.dev/docs/api/admin-graphql) and [Github](https://docs.github.com/en/graphql). There will be a lot to learn from these players. Plus, there are several articles explaining the technical decision from big tech companies on migrating to GraphQL. Check it out these case studies from [Github](https://github.blog/2016-09-14-the-github-graphql-api/) and [Paypal](https://medium.com/paypal-tech/graphql-a-success-story-for-paypal-checkout-3482f724fb53) to continue exploring.
