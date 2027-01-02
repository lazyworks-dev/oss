# LazyWorks open source

The libraries share a vocabulary for validation, localization and diagnostics.

## Schema values

**Form value**

The decoded value an application edits, such as a calendar date.

**Wire value**

The encoded representation sent to or returned by Convex, such as a timestamp in milliseconds.

**Projection**

The part of a schema that Convex can check with native validators. Two valid timestamps can still represent a reversed time range.

**Schema wrapper**

A function builder that checks arguments and results against the full schema while keeping **wire values** in the handler.

## Localization

**Descriptor**

A description of a validation failure with its field path, message key and parameters. A **catalog** supplies the words.

**Catalog**

A set of messages for one locale. A **preview catalog** still needs native-speaker review.

**Form error**

A message for the form as a whole. A field error belongs to a specific input.

## Developer tools

**Packed consumer**

An isolated application that installs the package archives a downstream project would receive.

**Effect diagnostic**

A finding from Effect’s language service. A file with no findings and a file checked without the service are different outcomes.
