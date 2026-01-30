@root-tag
Feature: The Internet Guinea Pig Website

# Background:
#   Given User clear browser all

  @WEB-1 @web @english
  Scenario: WEB-1>>As a user, I can log into the secure area
    Given User go to demo_web apps
    When demoApp/loginPage User fill username with staticData username
    And demoApp/loginPage User fill password with properties password_login
    And demoApp/loginPage User click submit
    Then demoApp Verify contains text translation toast_login_success_text will be displayed
    And demoApp Verify contains text translation toast_login_failed_text will not displayed

  @WEB-2 @web @indonesia
  Scenario: WEB-2>>As a user, I can log into the secure area
    Given User go to demo_web apps
    When demoApp/loginPage User fill username with staticData username
    And demoApp/loginPage User fill password with properties password_login
    And demoApp/loginPage User click submit
    Then demoApp Verify contains text translation toast_login_success_text will not displayed

  @WEB-3 @web @english
  Scenario: WEB-3>>As a user, I can't log into the secure area
    Given User go to demo_web apps
    When demoApp/loginPage User fill username with data foobar
    And demoApp/loginPage User fill password with data berfoo
    And demoApp/loginPage User click submit
    Then demoApp Verify contains text data You logged into a secure area! will not displayed
    And demoApp Verify contains text data Your username is invalid! will be displayed

  @WEB-4 @web @indonesia
  Scenario: WEB-4>>As a user, I can't log into the secure area
    Given User go to demo_web apps
    When demoApp/loginPage User fill username with data foobar
    And demoApp/loginPage User fill password with data berfoo
    And demoApp/loginPage User click submit
    Then demoApp Verify contains text translation toast_login_failed_text will not displayed
