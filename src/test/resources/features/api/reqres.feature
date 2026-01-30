@root-tag
Feature: Reqres API Testing

  @API-1 @api
  Scenario: API-1>>Get list of users
    Given User get data json template getListUser
    When User send GET request
    Then User verify response 200 code

  @API-2 @api
  Scenario: API-2>>Get single user
    Given User get data json template getSingleUser
    And User update value of endpoint using last 2
    When User send GET request
    Then User verify response 200 code

  @API-3 @api
  Scenario: API-3>>Create user
    Given User get data json template postCreateUser
    When User send POST request
    Then User verify response 201 code
