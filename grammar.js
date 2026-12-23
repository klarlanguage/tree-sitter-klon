// oxlint-disable no-unused-vars
/**
 * @file Klon grammar for tree-sitter
 * @author ProCode Software
 * @license MIT
 */

/// <reference types="tree-sitter-cli/dsl" />
// @ts-check

let stringEscape

export default grammar({
    name: 'klon',
    extras: $ => [/\s/, $.comment],
    externals: $ => [$.indent, $.dedent],
    supertypes: $ => [$.value],
    word: $ => $.identifier,
    conflicts: $ => [[$.unquoted_string], [$.multiline_list, $.multiline_object]],
    rules: {
        source_file: $ => choice($.multiline_object, $.multiline_list, $.value),
        // TODO: Nested block comments
        comment: () =>
            token(choice(seq('//', /.*/), seq('/*', /[^*]*\*+([^/*][^*]*\*+)*/, '/'))),

        value: $ =>
            choice(
                $.numeric_literal,
                $.string_literal,
                $.bool_literal,
                $.none_literal,
                $.inline_list,
                $.inline_object,
                $.variable_ref,
                $.string_sequence,
                $.unquoted_string
            ),

        // Literals
        numeric_literal: $ => choice($.int_literal, $.float_literal),
        int_literal: $ => choice($.hex_literal, $.decimal_literal, $.binary_literal),
        hex_literal: () => /0x[A-Fa-f0-9_]+/,
        binary_literal: () => /0b[0-1_]+/,
        decimal_literal: () => /[0-9](?:[0-9_]*[0-9])?/,
        float_literal: () =>
            choice(/[0-9_]+\.[0-9_]+([eE][+-]?[0-9_]+)?/, /[0-9_]+[eE][+-]?[0-9_]+/),
        bool_literal: () => choice('true', 'false'),
        none_literal: () => 'none',

        // String
        // Mostly taken from tree-sitter-klar
        ...((stringEscape =
            // See https://github.com/klarlanguage/klar/tree/main/internal/lexer/string.go
            /** @param {any} $ @param {string[]} extraChars */
            ($, ...extraChars) =>
                token.immediate(
                    seq(
                        '\\',
                        choice(
                            alias(
                                new RegExp(`[\\\\befnrt${extraChars.join('')}]`),
                                $.character_escape
                            ),
                            alias(/x[0-9A-Fa-f]/, $.hex_escape),
                            alias(/u\{[0-9A-Fa-f]{2,6}\}/, $.unicode_escape)
                        )
                    )
                )),
        {}),
        string_literal: $ =>
            choice($.single_quoted_string, $.double_quoted_string, $.wrap_string),
        wrap_string: $ =>
            choice($.single_quoted_wrap_string, $.double_quoted_wrap_string),
        single_quoted_string: $ =>
            seq("'", repeat($._single_quoted_string_fragment), "'"),
        double_quoted_string: $ =>
            seq('"', repeat($._double_quoted_string_fragment), '"'),
        single_quoted_wrap_string: $ =>
            seq(">'", repeat($._single_quoted_string_fragment), "'"),
        double_quoted_wrap_string: $ =>
            seq('>"', repeat($._double_quoted_string_fragment), '"'),
        _single_quoted_string_fragment: $ =>
            choice(
                alias(token.immediate(prec(1, /[^\n'\\]+/)), $.string_text_fragment),
                alias(stringEscape($, "'"), $.string_escape)
            ),
        _double_quoted_string_fragment: $ =>
            choice(
                alias(token.immediate(prec(1, /[^{"\\]+/)), $.string_text_fragment),
                $.variable_ref,
                alias(stringEscape($, '"', '$'), $.string_escape)
            ),
        unquoted_string: $ =>
            repeat1(
                choice(
                    alias(
                        // /[\p{L}\p{M}\p{N}\p{P}\p{S}\s]+/u
                        // oxlint-disable-next-line no-useless-escape
                        token.immediate(prec(1, /[^'"\\$@:,\]}{\[\n]+/u)),
                        $.string_text_fragment
                    ),
                    alias(stringEscape($), $.string_escape)
                )
            ),
        unquoted_string_no_comma: $ => '',

        string_sequence: $ => {
            const part = choice(
                $.string_literal,
                $.variable_ref,
                $.class_ref,
                $.unquoted_string
            )
            return prec.left(-1, seq(part, repeat1(part)))
        },

        // Object
        object_key_part: $ =>
            choice(
                $.numeric_literal,
                $.string_literal,
                $.bool_literal,
                $.none_literal,
                $.identifier
            ),
        object_key_path: $ =>
            seq($.object_key_part, repeat1(seq('.', $.object_key_part))),
        object_key: $ => choice($.object_key_path, $.object_key_part),

        multiline_object: $ =>
            seq(
                $.indent,
                // TODO: Is \n needed before multiline_object
                repeat1(
                    seq(
                        choice(
                            seq($.object_key, ':', choice($.value, $.multiline_object)),
                            $.spread
                        ),
                        '\n'
                    )
                ),
                $.dedent
            ),

        // List
        multiline_list: $ =>
            seq($.indent, repeat1(seq(choice($.value, $.spread), '\n')), $.dedent),

        // See:
        // - https://github.com/tree-sitter/tree-sitter-javascript/blob/master/grammar.js#L643
        // - https://github.com/tree-sitter/tree-sitter-go/blob/master/grammar.js#L800
        // - https://github.com/gleam-lang/tree-sitter-gleam/blob/main/grammar.js#L469
        inline_list: $ => seq('[', sep(choice($.value, $.spread), ',', true), ']'),
        inline_object: $ =>
            seq(
                '{',
                sep(
                    choice(seq($.object_key, ':', $.value), $.spread),
                    choice(',', '\n'),
                    true
                ),
                '}'
            ),

        spread: $ => seq('<-', $.variable_ref),
        variable_ref: $ => choice($.unbraced_variable_ref, $.braced_variable_ref),
        unbraced_variable_ref: $ => seq('$', $.identifier),
        braced_variable_ref: $ => seq('${', $.identifier, '}'),
        identifier: () => /[\p{L}_][\p{L}\p{N}_]*/u,
        class_ref: $ => seq('@', $.identifier),
    },
})

// Based on commaSep and commaSep1 from
// https://github.com/tree-sitter/tree-sitter-go/blob/master/grammar.js
// and https://github.com/tree-sitter/tree-sitter-javascript/blob/master/grammar.js

/**
 * Creates a rule to match one or more of the rules separated by `separator`
 *
 * @param {RuleOrLiteral} rule
 * @param {boolean} allowTrailing
 * @param {RuleOrLiteral} separator
 *
 * @returns {SeqRule}
 */
function sep1(rule, separator, allowTrailing = false) {
    return seq(
        rule,
        repeat(seq(separator, rule)),
        ...(allowTrailing ? [optional(separator)] : [])
    )
}

/**
 * Creates a rule to match one or more of the rules separated by a comma
 *
 * @param {RuleOrLiteral} rule
 * @param {boolean} allowTrailing
 *
 * @returns {SeqRule}
 */
function commaSep1(rule, allowTrailing = false) {
    return seq(rule, repeat(seq(',', rule)), ...(allowTrailing ? [optional(',')] : []))
}

/**
 * Creates a rule to optionally match one or more of the rules separated by a comma
 *
 * @param {RuleOrLiteral} rule
 * @param {boolean} allowTrailing
 *
 * @returns {ChoiceRule}
 */
function commaSep(rule, allowTrailing = false) {
    return optional(commaSep1(rule, allowTrailing))
}

/**
 * Creates a rule to optionally match one or more of the rules separated by `separator`
 *
 * @param {RuleOrLiteral} rule
 * @param {RuleOrLiteral} separator
 * @param {boolean} allowTrailing
 *
 * @returns {ChoiceRule}
 */
function sep(rule, separator, allowTrailing = false) {
    return optional(sep1(rule, separator, allowTrailing))
}
