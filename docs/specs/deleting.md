# Deleting

- **DEL-1** Deleting always asks first, naming the record and what will happen, with real counts. For example: "Delete Northwind Trading?" with "Its 4 contacts and 2 deals will be kept, with no organization." Deleting an activity asks too, quoting its description and naming the timelines it will leave.
- **DEL-2** Deleting never removes other organizations, contacts or deals. An activity goes only when it has no contact or deal left, or is deleted itself.
- **DEL-3** Deleting can't be undone. The address of a deleted record is never reused for a new one.
