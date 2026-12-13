package handlers

import "strconv"

func money(v float64) string { return strconv.FormatFloat(v, 'f', 2, 64) }
