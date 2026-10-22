#include "tree_sitter/alloc.h"
#include "tree_sitter/array.h"
#include "tree_sitter/parser.h"

enum TokenType {
    Indent,
    Dedent,
};

void* tree_sitter_klon_external_scanner_create() {
    // ...
}

void tree_sitter_klon_external_scanner_destroy(void* payload) {
    // ...
}

unsigned tree_sitter_klon_external_scanner_serialize(void* payload, char* buffer) {
    // ...
}

void tree_sitter_klon_external_scanner_deserialize(
    void* payload, const char* buffer, unsigned length
) {
    // ...
}

bool tree_sitter_klon_external_scanner_scan(
    void* payload, TSLexer* lexer, const bool* valid_symbols
) {
    // ...
}
