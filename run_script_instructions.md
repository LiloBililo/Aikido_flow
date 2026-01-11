I have created a script to insert the 'Ikkyo' movement into your database. To run it, please execute the following command in your terminal:

```bash
npm run db:seed
```

This command will execute the script and you should see a confirmation message in the console indicating that the insertion was successful. The output should look something like this:

```
Inserting test movement...
Insert successful: [
  {
    id: 1,
    name: 'Ikkyo',
    description: 'First principle',
    category: 'fundacional',
    videoUrl: null,
    userId: null,
    order: 0
  }
]
```

This will confirm that Neon has accepted the insert.
