---
title: "Building a Photo Gallery with Rails and Shrine"
date: "2021-01-18"
lang: "en"
source: "https://dev.to/reservaink/shrine-photo-uploader-galeria-de-fotos-2c21"
topics: [Applications]
---

Have you ever built a web app that lets people upload photos? At Reserva INK, we wanted sellers to be able to show their T-shirts in real life. A shopper looking at a photo could then find the designs in it.

Here’s what we built in Rails. First, sellers upload their photos.

![Seller dashboard with an upload form and three photos](/media/rails-shrine-gallery-0.png)

Then they link each photo to the T-shirts it shows.

![Selecting a T-shirt design to associate with a photo](/media/rails-shrine-gallery-1.png)

Shoppers can browse the gallery and select a photo to see the related products.

![The public store gallery](/media/rails-shrine-gallery-2.png)

![A photo with its related products](/media/rails-shrine-gallery-3.png)

We used [Shrine](https://github.com/shrinerb/shrine) for file uploads. I’ll walk through how we installed it, modeled the relationships, built the forms and connected the controller actions. We’re sharing what worked for us, and we’d love to hear how other Rails developers would approach it.

*These excerpts describe the 2021 implementation. I’ve edited the examples for readability and corrected typos in the translation. The original routes used GET for some actions that changed data. In a new app, I’d use POST or DELETE for those actions and scope every lookup to the signed-in seller.*

### Installing Shrine

First, add the gem to the Gemfile.

```ruby
gem "shrine", "~> 3.0"
```

Then configure storage in `config/initializers/shrine.rb`. We used local files in development and S3 in production. Each environment needs a temporary cache for incoming files and a permanent store for saved attachments.

```ruby
require "shrine"
require "shrine/storage/file_system"

if Rails.env.development?
  Shrine.storages = {
    cache: Shrine::Storage::FileSystem.new("public", prefix: "uploads/cache"),
    store: Shrine::Storage::FileSystem.new("public", prefix: "uploads")
  }
elsif Rails.env.production?
  require "shrine/storage/s3"
  s3_options = {
    bucket: ENV.fetch("S3_BUCKET"),
    region: ENV.fetch("AWS_REGION")
  }
  Shrine.storages = {
    cache: Shrine::Storage::S3.new(prefix: "cache", **s3_options),
    store: Shrine::Storage::S3.new(prefix: "store", **s3_options)
  }
end

Shrine.plugin :activerecord
Shrine.plugin :cached_attachment_data
Shrine.plugin :restore_cached_data
```

The last three lines connect Shrine to Active Record, let the form retain a cached upload when it’s displayed again and restore metadata for cached files.

### Modeling a gallery

We needed to represent three things. A store owns a gallery, a gallery contains photos, and a photo can show several designs.

#### Gallery

We started with one gallery per store. Giving each gallery its own `id` and a `store_id` meant we could support multiple galleries per store later without changing the shape of the table.

#### Picture

A store can have any number of photos. Each picture has an `id`, a `gallery_id` and an `image_data` field. Following the gallery association tells us which store owns the picture.

#### Linking pictures to products

The same shirt can appear in many photos, and a single photo can feature several shirts. We used a join table with an `id`, a `picture_id` and an `art_id`. In our application, an “art” is the design printed on a product.

Here are the model generators we started with.

```bash
rails generate model Gallery store:references
rails generate model Picture gallery:references image_data:text
rails generate model PictureRelatedProduct picture:references art:references
```

The `references` fields give us the foreign keys for the associations. The name `image_data` follows Shrine’s convention of storing attachment data in a column named `<name>_data`.

#### Attaching the uploader

First we created an uploader in `app/uploaders/store_picture_uploader.rb`.

```ruby
class StorePictureUploader < Shrine
end
```

Then we included the attachment module in `app/models/picture.rb`.

```ruby
class Picture < ApplicationRecord
  include StorePictureUploader::Attachment(:image)
end
```

The attachment name is `image`, so Shrine knows to use `image_data` for storage. And the third step? There isn’t one. That’s all we needed to connect the uploader to the model.

### Building the views

We had three interfaces. Sellers could upload photos, edit them and link them to products. Customers saw the public gallery. We built that last part using a separate domain-driven design, so here I’ll focus on the two dashboard views in `app/views/user/dashboard/galleries/`.

#### Uploading a photo

Here’s the form in `index.html.erb`.

```html
<%= form_for :picture, url: gallery_upload_path do |f| %>
  <%= f.hidden_field :image %>
  <%= f.file_field :image %>
  <%= f.submit "Upload photo" %>
<% end %>
```

The form groups its fields under `picture`. The file input is named `image`, following the attachment name we chose above. The form posts to `gallery_upload_path`.

```ruby
post '/user/dashboard/gallery/', to: 'user/dashboard/galleries#upload', as: :gallery_upload
```

Here’s how it looked with some CSS and Bootstrap helpers.

![Upload form with file size and format hints](/media/rails-shrine-gallery-9.png)

#### Deleting or replacing a photo

In `edit_image.html.erb`, we passed the picture ID to the delete route.

```html
<%= link_to gallery_delete_picture_path(@image.id) do %>
  <button> Delete photo from gallery </button>
<% end %>
```

```ruby
get '/user/dashboard/gallery/delete/:id', to: 'user/dashboard/galleries#delete', as: :gallery_delete_picture
```

Replacing the photo also requires its ID. We used a file input with `onchange="this.form.submit()"` so selecting a replacement would submit the form immediately.

```html
<%= form_for :picture, url: gallery_update_picture_path(@image.id) do |f| %>
```

```ruby
post '/user/dashboard/gallery/update/:pic_id', to: 'user/dashboard/galleries#update', as: :gallery_update_picture
```

![Controls for replacing or deleting a gallery photo](/media/rails-shrine-gallery-13.png)

#### Linking a design to a photo

We displayed the seller’s designs in a carousel. We loaded them with `@arts = @store.arts`, then iterated over the collection. Each **Add** button passed both the design ID and the photo ID to the controller.

```erb
<% @arts.each do |art| %>
  <%= link_to gallery_insert_related_path(art.id, @image.id) do %>
    Add
  <% end %>
<% end %>
```

```ruby
get '/user/dashboard/gallery/insert_related/:art_id/:pic_id', to: 'user/dashboard/galleries#insert_related', as: :gallery_insert_related
```

To remove the association, the **Remove** link passed the same two IDs to a different route.

```html
<%= link_to gallery_remove_related_path(art.id, @image.id) do %>
  <button> Remove </button>
<% end %>
```

```ruby
get '/user/dashboard/remove_related/:art_id/:pic_id', to: 'user/dashboard/galleries#remove_related', as: :gallery_remove_related
```

### Connecting the controller

We put the dashboard actions in `app/controllers/user/dashboard/galleries_controller.rb`.

#### Loading the store and gallery

A Rails `before_action` prepares the seller’s store and gallery before the requested action runs. That gives each action access to the same instance variables.

```ruby
class User::Dashboard::GalleriesController < ApplicationController
  before_action :load_store_and_gallery

  # Controller actions go here.

  private

  def load_store_and_gallery
    @store = current_user&.store
    @gallery = @store&.gallery || Gallery.new(store: @store)
  end
end
```

Our authentication setup provides `current_user`. Ruby’s safe navigation operator, `&.`, stops the chain if the receiver is nil. If the store has no gallery yet, we build one.

#### Creating a picture

The upload form posts to the `upload` action. We create a picture from the permitted parameters and assign the gallery loaded by the callback.

```ruby
def upload
  @picture = Picture.new(post_params)
  @picture.gallery = @gallery

  if !@picture.save
    flash[:error] = @picture.errors.messages[:image]
  end
end


private
def post_params
  params.require(:picture).permit(:image)
end
```

What happens if the seller submits the form without selecting a file? We added a validation in `app/models/picture.rb`.

```ruby
validate :validate_image

def validate_image
  errors.add(:image, "Please add an image") if image.blank?
end
```

An empty upload adds an error to the picture and prevents it from being saved. When `save` returns false, the controller can read `@picture.errors.messages[:image]` and display the reason.

#### Updating a picture

The replacement form posts to `gallery_update_picture_path(@image.id)`. We fetch the existing record, update it and use the first full error message if validation fails.

```ruby
def update
  @picture = @gallery.pictures.find(params[:pic_id])
  unless @picture.update(post_params)
    flash[:error] = @picture.errors.full_messages.first
  end
end
```

#### Deleting a picture

The delete action receives the picture ID, destroys the record and sends the seller back to the gallery.

```ruby
def delete
  @gallery.pictures.find(params[:id]).destroy
  redirect_to user_dashboard_gallery_path
end
```

Here’s the route for that destination.

```ruby
get '/user/dashboard/gallery(/:page)', to: 'user/dashboard/galleries#index', as: :user_dashboard_gallery
```

#### Adding an association

By the time we wrote the controller, we called the join model `GalleryRelatedPicture`. The **Add** action takes the two IDs from the carousel and saves the relationship.

```ruby
def insert_related
  picture = @gallery.pictures.find(params[:pic_id])
  art = @store.arts.find(params[:art_id])
  related = GalleryRelatedPicture.new(art_id: art.id, picture: picture, gallery: @gallery)
  flash[:error] = related.errors.full_messages.first unless related.save
  redirect_back(fallback_location: root_path)
end
```

The idea was to send the seller back to the page they came from. We originally used `request.referrer` for that. With `redirect_back` we can also specify a fallback when the referrer is missing.

#### Removing an association

We look up the relationship using the design, picture and gallery IDs. Destroying that record removes the link while keeping the photo and design intact.

```ruby
def remove_related
  @related = GalleryRelatedPicture.find_by(art_id: params[:art_id], picture_id: params[:pic_id], gallery_id: @gallery.id)

  @related.destroy

  redirect_back(fallback_location: root_path)
end
```

### A few weeks later

Within a few weeks of launching, we had more than 1,000 photos in the `Picture` table. Sellers loved the feature, and we were proud to see how they used it in their stores.

Three early examples were [OWM](https://www.reserva.ink/owm/gallery), [Blog do Cavaco](https://www.reserva.ink/blogdocavaco/gallery) and [Inspiring Girls](https://www.reserva.ink/inspiringgirls/gallery).

If you’ve built something similar, I’d love to hear what worked for you. We wanted to bring Rails developers together so we could keep sharing what we learned.
