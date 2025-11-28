/// <reference path="../pb_data/types.d.ts" />
migrate((app) => {
  const collection = app.findCollectionByNameOrId("pbc_3384545563")

  // update field
  collection.fields.addAt(8, new Field({
    "hidden": false,
    "id": "file142008537",
    "maxSelect": 5,
    "maxSize": 26214400,
    "mimeTypes": [
      "image/jpeg",
      "image/png"
    ],
    "name": "photos",
    "presentable": false,
    "protected": false,
    "required": false,
    "system": false,
    "thumbs": [],
    "type": "file"
  }))

  return app.save(collection)
}, (app) => {
  const collection = app.findCollectionByNameOrId("pbc_3384545563")

  // update field
  collection.fields.addAt(8, new Field({
    "hidden": false,
    "id": "file142008537",
    "maxSelect": 5,
    "maxSize": 1048576,
    "mimeTypes": [
      "image/jpeg",
      "image/png"
    ],
    "name": "photos",
    "presentable": false,
    "protected": false,
    "required": false,
    "system": false,
    "thumbs": [],
    "type": "file"
  }))

  return app.save(collection)
})
