(comment) @comment

; Punctuation
; ========
[
  "["
  "]"
  "{"
  "}"
  "${"
] @punctuation.bracket

[
  "$"
  "."
  "@"
  ":"
  ","
] @punctuation.delimiter

"<-" @operator

; Literals
; ========
[
  (int_literal)
  (float_literal)
] @number

(string_literal) @string

(unquoted_string) @string

(string_escape) @string.escape

[
  "true"
  "false"
  ;"none"
] @constant.builtin

(object_key_part (identifier) @property)

(class_ref
  (identifier) @attribute) ; TODO: Haven't decided on this
